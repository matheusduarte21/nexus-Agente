/* eslint @typescript-eslint/require-await: off -- Promise-returning test doubles use resolved promises. */
import { jest } from '@jest/globals';

import type { CustomerIdentity } from '../src/modules/auth';
import type { DatabaseTransaction } from '../src/platform/database/customer-transaction';
import type { DatabaseService } from '../src/platform/database/database.service';
import type { CancellationContext } from '../src/modules/cancellation/application/cancellation-workflow';
import type { KnowledgeSearchResult } from '../src/modules/knowledge/domain/knowledge-search-result';
import { PostgresCancellationStore } from '../src/modules/cancellation/infrastructure/postgres-cancellation.store';
import { PostgresKnowledgeRepository } from '../src/modules/knowledge/infrastructure/persistence/postgres-knowledge.repository';
import { EMBEDDING_DIMENSIONS } from '../src/shared/embedding.constants';

const customer: CustomerIdentity = { customerId: 'customer-1' };
const context: CancellationContext = {
  customer,
  sessionId: 'session-1',
  correlationId: 'correlation-1',
};

function cancellationDatabase(
  options: {
    request?: {
      id: string;
      orderId: string;
      status: string;
      idempotencyKey: string;
      hasExpired: boolean;
    };
    expired?: Array<{ id: string }>;
    existing?: Array<{
      id: string;
      orderId: string;
      sessionId: string;
      status: string;
      expiresAt: Date;
    }>;
    created?: { id: string; expiresAt: Date };
    updated?: Array<{ id: string }>;
  } = {},
) {
  const selected = options.request ? [options.request] : [];
  const existing = options.existing ?? [];
  const insertQuery = {
    values: jest.fn((values: unknown) => {
      void values;
      return insertQuery;
    }),
    returning: jest.fn(async () => (options.created ? [options.created] : [])),
  };
  const updateQuery = {
    set: jest.fn((values: unknown) => {
      void values;
      return updateQuery;
    }),
    where: jest.fn(() => updateQuery),
    returning: jest.fn(async () => options.updated ?? options.expired ?? []),
  };
  const txMock = {
    execute: jest.fn(async () => undefined),
    insert: jest.fn(() => insertQuery),
    update: jest.fn(() => updateQuery),
    select: jest.fn(() => ({
      from: jest.fn(() => ({
        where: jest.fn(() =>
          Object.assign([...existing], {
            for: jest.fn(async () => selected),
            limit: jest.fn(async () => existing),
          }),
        ),
      })),
    })),
  };
  const tx = txMock as unknown as DatabaseTransaction;
  const withCustomer = jest.fn(
    async (
      _identity: CustomerIdentity,
      work: (transaction: DatabaseTransaction) => Promise<unknown>,
    ) => work(tx),
  );
  const database = { withCustomer } as unknown as DatabaseService;
  return { database, withCustomer, txMock, insertQuery, updateQuery };
}

describe('PostgresCancellationStore', () => {
  it('creates a scoped confirmation and returns an existing pending request idempotently', async () => {
    const expiresAt = new Date('2026-12-01T10:00:00Z');
    const createMocks = cancellationDatabase({
      created: { id: 'request-new', expiresAt },
    });
    const store = new PostgresCancellationStore(createMocks.database);
    await expect(store.prepare(context, 'order-1')).resolves.toMatchObject({
      kind: 'confirmation_required',
      confirmation: { requestId: 'request-new', orderId: 'order-1' },
    });
    expect(createMocks.withCustomer).toHaveBeenCalledTimes(1);
    expect(createMocks.txMock.execute).toHaveBeenCalledTimes(1);
    expect(createMocks.insertQuery.values.mock.calls.length).toBeGreaterThan(0);

    const pendingMocks = cancellationDatabase({
      existing: [
        {
          id: 'request-existing',
          orderId: 'order-1',
          sessionId: 'session-1',
          status: 'awaiting_confirmation',
          expiresAt,
        },
      ],
    });
    await expect(
      new PostgresCancellationStore(pendingMocks.database).prepare(
        context,
        'order-1',
      ),
    ).resolves.toMatchObject({
      kind: 'confirmation_required',
      confirmation: { requestId: 'request-existing' },
    });
  });

  it('expires stale requests, conflicts on active requests, and fails if creation returns no row', async () => {
    const expiredMocks = cancellationDatabase({
      expired: [{ id: 'old-request' }],
      existing: [
        {
          id: 'another-request',
          orderId: 'order-2',
          sessionId: 'session-2',
          status: 'requested',
          expiresAt: new Date('2026-12-01T10:00:00Z'),
        },
      ],
    });
    await expect(
      new PostgresCancellationStore(expiredMocks.database).prepare(
        context,
        'order-1',
      ),
    ).resolves.toEqual({ kind: 'conflict' });
    expect(expiredMocks.insertQuery.values.mock.calls.length).toBeGreaterThan(
      0,
    );

    const failedCreation = cancellationDatabase();
    await expect(
      new PostgresCancellationStore(failedCreation.database).prepare(
        context,
        'order-1',
      ),
    ).rejects.toThrow('Cancellation creation failed');
  });

  it.each([
    ['requested', 'confirm', 'requested'],
    ['processing', 'confirm', 'processing'],
    ['confirmed', 'confirm', 'processing'],
    ['rejected', 'confirm', 'rejected'],
    ['expired', 'confirm', 'expired'],
    ['failed', 'confirm', 'failed'],
  ] as const)(
    'returns terminal/in-progress status %s without claiming',
    async (status, decision, kind) => {
      const mocks = cancellationDatabase({
        request: {
          id: 'request-1',
          orderId: 'order-1',
          status,
          idempotencyKey: 'key-1',
          hasExpired: false,
        },
      });
      await expect(
        new PostgresCancellationStore(mocks.database).decide(
          context,
          'request-1',
          decision,
        ),
      ).resolves.toEqual({ kind });
    },
  );

  it('expires overdue requests, rejects explicit declines, and claims confirmations', async () => {
    const expiredMocks = cancellationDatabase({
      request: {
        id: 'request-1',
        orderId: 'order-1',
        status: 'awaiting_confirmation',
        idempotencyKey: 'key-1',
        hasExpired: true,
      },
    });
    await expect(
      new PostgresCancellationStore(expiredMocks.database).decide(
        context,
        'request-1',
        'confirm',
      ),
    ).resolves.toEqual({ kind: 'expired' });

    const rejectedMocks = cancellationDatabase({
      request: {
        id: 'request-1',
        orderId: 'order-1',
        status: 'awaiting_confirmation',
        idempotencyKey: 'key-1',
        hasExpired: false,
      },
    });
    await expect(
      new PostgresCancellationStore(rejectedMocks.database).decide(
        context,
        'request-1',
        'reject',
      ),
    ).resolves.toEqual({ kind: 'rejected' });

    const confirmedMocks = cancellationDatabase({
      request: {
        id: 'request-1',
        orderId: 'order-1',
        status: 'awaiting_confirmation',
        idempotencyKey: 'key-1',
        hasExpired: false,
      },
    });
    await expect(
      new PostgresCancellationStore(confirmedMocks.database).decide(
        context,
        'request-1',
        'confirm',
      ),
    ).resolves.toEqual({
      kind: 'claimed',
      requestId: 'request-1',
      orderId: 'order-1',
      idempotencyKey: 'key-1',
    });
  });

  it('scopes decisions and finishes to the owning session and customer', async () => {
    const missingMocks = cancellationDatabase();
    await expect(
      new PostgresCancellationStore(missingMocks.database).decide(
        context,
        'foreign-request',
        'confirm',
      ),
    ).resolves.toEqual({ kind: 'not_found' });

    const finishMocks = cancellationDatabase({
      updated: [{ id: 'request-1' }],
    });
    await expect(
      new PostgresCancellationStore(finishMocks.database).finish(
        context,
        'request-1',
        'requested',
      ),
    ).resolves.toBeUndefined();
    await expect(
      new PostgresCancellationStore(finishMocks.database).finish(
        context,
        'request-1',
        'failed',
      ),
    ).resolves.toBeUndefined();

    const invalidFinish = cancellationDatabase();
    await expect(
      new PostgresCancellationStore(invalidFinish.database).finish(
        context,
        'request-1',
        'requested',
      ),
    ).rejects.toThrow('Invalid cancellation state');
  });
});

function knowledgeDatabase(results: KnowledgeSearchResult[]) {
  const limit = jest.fn(async () => results);
  const orderBy = jest.fn(() => ({ limit }));
  const where = jest.fn(() => ({ orderBy, limit }));
  const innerJoin = jest.fn(() => ({ where, orderBy, limit }));
  const from = jest.fn(() => ({ innerJoin, where, orderBy, limit }));
  const select = jest.fn(() => ({ from }));
  const db = { select };
  return { db, select, innerJoin, limit };
}

describe('PostgresKnowledgeRepository', () => {
  const embedding = Array.from({ length: EMBEDDING_DIMENSIONS }, (_, index) =>
    index === 0 ? 1 : 0,
  );
  const result: KnowledgeSearchResult = {
    chunkId: 'chunk-1',
    documentId: 'document-1',
    sourceKey: 'returns.md',
    title: 'Returns',
    version: 1,
    content: 'Returns within 30 days.',
    chunkIndex: 0,
    pageNumber: 1,
    section: 'Returns',
    score: 0.9,
  };

  it('runs semantic and lexical ranked searches with the returned repository evidence', async () => {
    const mocks = knowledgeDatabase([result]);
    const repository = new PostgresKnowledgeRepository({
      db: mocks.db,
    } as unknown as ConstructorParameters<
      typeof PostgresKnowledgeRepository
    >[0]);
    await expect(
      repository.semanticSearch(embedding, 'embedding-v1', 10),
    ).resolves.toEqual([result]);
    await expect(
      repository.lexicalSearch('returns', 'embedding-v1', 10),
    ).resolves.toEqual([result]);
    expect(mocks.select.mock.calls).toHaveLength(2);
    expect(mocks.innerJoin.mock.calls).toHaveLength(2);
  });

  it('rejects invalid limits, query embeddings, and lexical search terms', async () => {
    const mocks = knowledgeDatabase([]);
    const repository = new PostgresKnowledgeRepository({
      db: mocks.db,
    } as unknown as ConstructorParameters<
      typeof PostgresKnowledgeRepository
    >[0]);
    await expect(
      repository.semanticSearch([], 'embedding-v1', 10),
    ).rejects.toThrow('Invalid query embedding');
    await expect(
      repository.semanticSearch(embedding, 'embedding-v1', 0),
    ).rejects.toThrow('Invalid search limit');
    await expect(
      repository.semanticSearch(embedding, 'embedding-v1', 51),
    ).rejects.toThrow('Invalid search limit');
    await expect(
      repository.lexicalSearch('  ', 'embedding-v1', 10),
    ).rejects.toThrow('Invalid search query');
    await expect(
      repository.lexicalSearch('x', 'embedding-v1', 1.5),
    ).rejects.toThrow('Invalid search limit');
  });
});
