import { Pinecone } from "@pinecone-database/pinecone";

const serviceError = (message, status) => Object.assign(new Error(message), { status });

let cachedClient = null;
let cachedApiKey = null;

export function isPineconeConfigured() {
  return Boolean(process.env.PINECONE_API_KEY?.trim() && getPineconeIndexName());
}

export function getPineconeIndexName() {
  return (process.env.PINECONE_INDEX || process.env.PINECONE_INDEX_NAME || "").trim();
}

export function buildTenantFilter(tenantId, documentId) {
  const scopedTenantId = typeof tenantId === "string" ? tenantId.trim() : "";
  if (!scopedTenantId) {
    throw serviceError("Tenant context is required for document search", 403);
  }

  return {
    tenantId: { $eq: scopedTenantId },
    ...(documentId ? { documentId: { $eq: String(documentId) } } : {}),
  };
}

export function getPineconeIndex() {
  const apiKey = process.env.PINECONE_API_KEY?.trim();
  const indexName = getPineconeIndexName();

  if (!apiKey || !indexName) {
    throw serviceError(
      "Pinecone is not configured. Set PINECONE_API_KEY and PINECONE_INDEX in the backend environment.",
      503
    );
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new Pinecone({ apiKey });
    cachedApiKey = apiKey;
  }

  const namespace = process.env.PINECONE_NAMESPACE?.trim();
  return namespace
    ? cachedClient.index({ name: indexName, namespace })
    : cachedClient.index({ name: indexName });
}

/**
 * Upserts vector records in batches to Pinecone.
 */
export async function upsertDocumentVectors(records, batchSize = 50) {
  if (!Array.isArray(records) || records.length === 0) return;

  const index = getPineconeIndex();
  try {
    for (let i = 0; i < records.length; i += batchSize) {
      await index.upsert({ records: records.slice(i, i + batchSize) });
    }
  } catch (error) {
    if (error?.status) throw error;
    throw serviceError(`Pinecone vector storage failed: ${error?.message || "Unknown error"}`, 502);
  }
}

/**
 * Queries Pinecone using mandatory tenantId metadata filtering.
 */
export async function queryDocumentVectors({ vector, tenantId, documentId, topK = 5 }) {
  const filter = buildTenantFilter(tenantId, documentId);
  const index = getPineconeIndex();

  try {
    const response = await index.query({
      vector,
      topK: Math.max(1, Math.min(Number(topK) || 5, 10)),
      filter,
      includeMetadata: true,
    });
    return response?.matches || [];
  } catch (error) {
    if (error?.status) throw error;
    throw serviceError(`Pinecone vector search failed: ${error?.message || "Unknown error"}`, 502);
  }
}

/**
 * Deletes all vectors belonging to a document by deterministic vector IDs.
 */
export async function deleteDocumentVectors({ documentId, chunkCount = 0 }) {
  if (!documentId || chunkCount <= 0) return;

  const index = getPineconeIndex();
  const ids = Array.from({ length: chunkCount }, (_, i) => `${documentId}::${i}`);

  try {
    for (let i = 0; i < ids.length; i += 100) {
      await index.deleteMany({ ids: ids.slice(i, i + 100) });
    }
  } catch (error) {
    if (error?.status) throw error;
    throw serviceError(`Pinecone vector cleanup failed: ${error?.message || "Unknown error"}`, 502);
  }
}
