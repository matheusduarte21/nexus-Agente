/* eslint @typescript-eslint/require-await: off -- Promise-returning test doubles use resolved promises. */
import { jest } from '@jest/globals';

import type { KnowledgeSearchResult } from '../src/modules/knowledge/domain/knowledge-search-result';
import type { KnowledgeDocumentSource } from '../src/modules/knowledge/domain/knowledge-document';
import type { KnowledgeSearchRepository } from '../src/modules/knowledge/application/ports/knowledge-search.port';
import type { KnowledgeWriter } from '../src/modules/knowledge/application/ports/knowledge-writer.port';
import type { EmbeddingProvider } from '../src/modules/knowledge/application/ports/embedding-provider.port';
import { InvalidKnowledgeQueryError } from '../src/modules/knowledge/application/errors/invalid.knowledge-query.error';
import { SearchKnowledgeUseCase } from '../src/modules/knowledge/application/use-cases/search-knowledge.use-case';
import { IngestKnowledgeUseCase } from '../src/modules/knowledge/application/use-cases/ingest-knowledge.use-case';
import { reciprocalRankFusion } from '../src/modules/knowledge/application/services/reciprocal-rank-fusion';
import { DocumentChunker } from '../src/modules/knowledge/infrastructure/documents/document-chunker';
import { DocumentLoader } from '../src/modules/knowledge/infrastructure/documents/document-loader';
import {
  validateEmbeddingInputs,
  isValidEmbedding,
} from '../src/modules/knowledge/infrastructure/embeddings/embedding-validation';
import { MockEmbeddingProvider } from '../src/modules/knowledge/infrastructure/embeddings/mock-embedding.provider';

function searchResult(
  chunkId: string,
  score: number,
  content = `content ${chunkId}`,
): KnowledgeSearchResult {
  return {
    chunkId,
    documentId: `document-${chunkId}`,
    sourceKey: 'policies.md',
    title: 'Policies',
    version: 1,
    content,
    chunkIndex: Number(chunkId.replace(/\D/g, '')) || 0,
    pageNumber: null,
    section: null,
    score,
  };
}

const source: KnowledgeDocumentSource = {
  sourceKey: 'returns.md',
  title: 'Returns',
  contentHash: 'hash-1',
  pages: [
    {
      content: 'Trocas e devoluções são aceitas em até 30 dias.',
      pageNumber: 1,
    },
  ],
};

describe('Knowledge search and ranking', () => {
  it('combines lexical and semantic results, filters weak evidence and deduplicates citations', async () => {
    const repository: KnowledgeSearchRepository = {
      semanticSearch: async () => [
        searchResult('chunk-1', 0.9),
        searchResult('chunk-2', 0.1),
        searchResult('chunk-3', Number.NaN),
      ],
      lexicalSearch: async () => [
        searchResult('chunk-1', 2),
        searchResult('chunk-4', 1),
        searchResult('chunk-5', 0),
      ],
    };
    const embedQuery = jest.fn(async () => [0.2, 0.8]);
    const provider: EmbeddingProvider = {
      model: 'mock-embedding-v1',
      dimensions: 2,
      embedDocuments: async () => [],
      embedQuery,
    };

    await expect(
      new SearchKnowledgeUseCase(repository, provider).execute('  devolução  '),
    ).resolves.toMatchObject({
      status: 'found',
      evidence: [
        { citation: { chunkId: 'chunk-1' } },
        { citation: { chunkId: 'chunk-4' } },
      ],
    });
    expect(embedQuery).toHaveBeenCalledWith('devolução');
  });

  it('returns no evidence for empty search results and unavailable for provider or repository failures', async () => {
    const emptyRepository: KnowledgeSearchRepository = {
      semanticSearch: async () => [],
      lexicalSearch: async () => [],
    };
    const provider: EmbeddingProvider = {
      model: 'production-model',
      dimensions: 2,
      embedDocuments: async () => [],
      embedQuery: async () => [1, 0],
    };
    await expect(
      new SearchKnowledgeUseCase(emptyRepository, provider).execute('consulta'),
    ).resolves.toEqual({
      status: 'no_evidence',
      evidence: [],
    });
    await expect(
      new SearchKnowledgeUseCase(emptyRepository, {
        ...provider,
        embedQuery: async () => Promise.reject(new Error('embedding outage')),
      }).execute('consulta'),
    ).resolves.toEqual({ status: 'unavailable', evidence: [] });
    await expect(
      new SearchKnowledgeUseCase(
        {
          ...emptyRepository,
          lexicalSearch: async () =>
            Promise.reject(new Error('database outage')),
        },
        provider,
      ).execute('consulta'),
    ).resolves.toEqual({ status: 'unavailable', evidence: [] });
  });

  it('rejects invalid input and applies the stricter production similarity threshold', async () => {
    const repository: KnowledgeSearchRepository = {
      semanticSearch: async () => [searchResult('semantic', 0.3)],
      lexicalSearch: async () => [searchResult('lexical', 0.1)],
    };
    const provider: EmbeddingProvider = {
      model: 'production-model',
      dimensions: 2,
      embedDocuments: async () => [],
      embedQuery: async () => [1, 0],
    };
    const useCase = new SearchKnowledgeUseCase(repository, provider);
    for (const invalid of ['', '  ', 'x'.repeat(2001)]) {
      await expect(useCase.execute(invalid)).rejects.toBeInstanceOf(
        InvalidKnowledgeQueryError,
      );
    }
    const response = await useCase.execute('consulta');
    expect(response.status).toBe('found');
    if (response.status === 'found') {
      expect(response.evidence[0]?.citation.chunkId).toBe('lexical');
    }
  });

  it('fuses rankings deterministically and ignores duplicates within one ranking', () => {
    const ranked = reciprocalRankFusion([
      [
        searchResult('same', 0),
        searchResult('same', 0),
        searchResult('left', 0),
      ],
      [searchResult('same', 0), searchResult('right', 0)],
    ]);
    expect(ranked[0].chunk.chunkId).toBe('same');
    expect(ranked.map(({ chunk }) => chunk.chunkId)).toEqual([
      'same',
      'right',
      'left',
    ]);
  });
});

describe('Knowledge ingestion', () => {
  it('skips unchanged documents without calling the embedding provider', async () => {
    const embedDocuments = jest.fn(async () => [[1, 0]]);
    const writer: KnowledgeWriter = {
      findCurrentVersion: async () => 3,
      save: async () => ({
        sourceKey: source.sourceKey,
        version: 4,
        status: 'ingested',
      }),
    };
    const result = await new IngestKnowledgeUseCase(writer, {
      model: 'mock',
      dimensions: 2,
      embedQuery: async () => [1, 0],
      embedDocuments,
    }).execute(source, [
      { chunkIndex: 0, content: 'text', pageNumber: 1, section: null },
    ]);
    expect(result).toEqual({
      sourceKey: source.sourceKey,
      version: 3,
      status: 'skipped',
    });
    expect(embedDocuments).not.toHaveBeenCalled();
  });

  it('embeds batches, validates dimensions and values, then saves all chunks', async () => {
    const chunks = Array.from({ length: 33 }, (_, chunkIndex) => ({
      chunkIndex,
      content: `chunk-${chunkIndex}`,
      pageNumber: 1,
      section: null,
    }));
    const embedDocuments = jest.fn(async (texts: string[]) =>
      texts.map(() => [1, 0]),
    );
    let savedChunks: Parameters<KnowledgeWriter['save']>[1] = [];
    const save = jest.fn(
      (
        document: KnowledgeDocumentSource,
        chunksToSave: Parameters<KnowledgeWriter['save']>[1],
      ) => {
        void document;
        savedChunks = chunksToSave;
        return Promise.resolve({
          sourceKey: source.sourceKey,
          version: 1,
          status: 'ingested' as const,
        });
      },
    );
    const writer: KnowledgeWriter = {
      findCurrentVersion: async () => null,
      save,
    };
    await expect(
      new IngestKnowledgeUseCase(writer, {
        model: 'mock',
        dimensions: 2,
        embedDocuments,
        embedQuery: async () => [1, 0],
      }).execute(source, chunks),
    ).resolves.toMatchObject({ status: 'ingested' });
    expect(embedDocuments.mock.calls.map(([batch]) => batch.length)).toEqual([
      32, 1,
    ]);
    expect(savedChunks).toHaveLength(33);
  });

  it('rejects empty/oversized chunks, provider length mismatch, and invalid vectors', async () => {
    const writer: KnowledgeWriter = {
      findCurrentVersion: async () => null,
      save: async () => ({
        sourceKey: source.sourceKey,
        version: 1,
        status: 'ingested',
      }),
    };
    const chunk = {
      chunkIndex: 0,
      content: 'content',
      pageNumber: null,
      section: null,
    };
    const makeUseCase = (vectors: number[][]) =>
      new IngestKnowledgeUseCase(writer, {
        model: 'mock',
        dimensions: 2,
        embedDocuments: async () => vectors,
        embedQuery: async () => [1, 0],
      });
    await expect(makeUseCase([[1, 0]]).execute(source, [])).rejects.toThrow(
      'Invalid document chunks',
    );
    await expect(
      makeUseCase([[1, 0]]).execute(
        source,
        Array.from({ length: 1001 }, () => chunk),
      ),
    ).rejects.toThrow('Invalid document chunks');
    await expect(makeUseCase([]).execute(source, [chunk])).rejects.toThrow(
      'Invalid embedding batch',
    );
    await expect(makeUseCase([[1]]).execute(source, [chunk])).rejects.toThrow(
      'Invalid chunk embedding',
    );
    await expect(
      makeUseCase([[0, 0]]).execute(source, [chunk]),
    ).rejects.toThrow('Invalid chunk embedding');
    await expect(
      makeUseCase([[1, Number.NaN]]).execute(source, [chunk]),
    ).rejects.toThrow('Invalid chunk embedding');
  });
});

describe('Document processing and embeddings', () => {
  it('loads plain text with stable metadata and hashes the original bytes', async () => {
    const loader = new DocumentLoader();
    const bytes = Buffer.from('  Política de devolução  ', 'utf8');
    const loaded = await loader.load('returns.MD', bytes);
    expect(loaded).toMatchObject({
      sourceKey: 'returns.MD',
      title: 'returns',
      pages: [{ content: 'Política de devolução', pageNumber: null }],
    });
    expect(loaded.contentHash).toHaveLength(64);
  });

  it('rejects unsafe filenames, invalid sizes, unsupported formats and malformed UTF-8', async () => {
    const loader = new DocumentLoader();
    await expect(
      loader.load('../secret.txt', Buffer.from('x')),
    ).rejects.toThrow('Invalid document filename');
    await expect(loader.load('secret.txt', Buffer.alloc(0))).rejects.toThrow(
      'Invalid document size',
    );
    await expect(loader.load('secret.csv', Buffer.from('x'))).rejects.toThrow(
      'Unsupported document format',
    );
    await expect(
      loader.load('broken.txt', Buffer.from([0xc3, 0x28])),
    ).rejects.toThrow();
    await expect(loader.load('empty.txt', Buffer.from('   '))).rejects.toThrow(
      'Invalid extracted document content',
    );
  });

  it('splits pages into indexed chunks and rejects empty documents', async () => {
    const chunker = new DocumentChunker();
    const chunks = await chunker.split({
      ...source,
      pages: [
        { content: 'A'.repeat(2000), pageNumber: 1 },
        { content: 'Segunda página.', pageNumber: 2 },
      ],
    });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.map(({ chunkIndex }) => chunkIndex)).toEqual(
      chunks.map((_, index) => index),
    );
    expect(chunks.at(-1)).toMatchObject({
      pageNumber: 2,
      content: 'Segunda página.',
    });
    await expect(chunker.split({ ...source, pages: [] })).rejects.toThrow(
      'Invalid document chunk count',
    );
  });

  it('validates input sizes and generated vectors, and produces deterministic non-zero mock vectors', async () => {
    expect(() => validateEmbeddingInputs(['válido'])).not.toThrow();
    expect(() => validateEmbeddingInputs([])).toThrow(
      'Invalid embedding batch size',
    );
    expect(() => validateEmbeddingInputs(['  '])).toThrow(
      'Invalid embedding input',
    );
    expect(() => validateEmbeddingInputs(['x'.repeat(8001)])).toThrow(
      'Invalid embedding input',
    );
    expect(isValidEmbedding([1, 0])).toBe(false);
    expect(isValidEmbedding([Number.NaN])).toBe(false);

    const provider = new MockEmbeddingProvider();
    const [first, repeated] = await Promise.all([
      provider.embedQuery('café política'),
      provider.embedQuery('cafe politica'),
    ]);
    expect(first).toEqual(repeated);
    expect(first).toHaveLength(provider.dimensions);
    expect(isValidEmbedding(first)).toBe(true);
    expect(() => provider.embedDocuments(['', 'texto'])).toThrow(
      'Invalid embedding input',
    );
  });
});
