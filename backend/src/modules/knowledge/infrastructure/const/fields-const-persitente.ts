import {
  knowledgeChunks,
  knowledgeDocuments,
} from '../../../../platform/database/schema';

export const searchFields = {
  chunkId: knowledgeChunks.id,
  documentId: knowledgeDocuments.id,
  sourceKey: knowledgeDocuments.sourceKey,
  title: knowledgeDocuments.title,
  version: knowledgeDocuments.version,
  content: knowledgeChunks.content,
  chunkIndex: knowledgeChunks.chunkIndex,
  pageNumber: knowledgeChunks.pageNumber,
  section: knowledgeChunks.section,
};
