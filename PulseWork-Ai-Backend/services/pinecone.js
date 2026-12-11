import { Pinecone } from "@pinecone-database/pinecone";

const serviceError = (message, status) => Object.assign(new Error(message), { status });

let cachedClient = null;
let cachedApiKey = null;

export function isPineconeConfigured() {
  return Boolean(
    process.env.PINECONE_API_KEY?.trim()
      && getPineconeIndexName()
      && getPineconeTextField()
      && getPineconeEmbeddingModel()
  );
}

export function getPineconeIndexName() {
  return (process.env.PINECONE_INDEX || process.env.PINECONE_INDEX_NAME || "").trim();
}

export function getPineconeTextField() {
  return (process.env.PINECONE_TEXT_FIELD || "chunk_text").trim();
}

export function getPineconeEmbeddingModel() {
  return (process.env.PINECONE_EMBEDDING_MODEL || "llama-text-embed-v2").trim();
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

  if (!apiKey || !indexName || !getPineconeTextField()) {
    throw serviceError(
      "Pinecone is not configured. Set PINECONE_API_KEY, PINECONE_INDEX, and PINECONE_TEXT_FIELD in the backend environment.",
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
 * Upserts text documents; Pinecone's integrated model generates their embeddings.
 */
export async function upsertDocumentVectors(documents, batchSize = 50) {
  if (!Array.isArray(documents) || documents.length === 0) return;

  const index = getPineconeIndex();
  const textField = getPineconeTextField();
  try {
    for (let i = 0; i < documents.length; i += batchSize) {
      await index.documents.upsert({
        documents: documents.slice(i, i + batchSize).map((document) => ({
          _id: document.id,
          [textField]: document.text,
          ...document.metadata,
        })),
      });
    }
  } catch (error) {
    if (error?.status) throw error;
    throw serviceError(`Pinecone document storage failed: ${error?.message || "Unknown error"}`, 502);
  }
}

/**
 * Searches text using Pinecone integrated embedding and mandatory tenant metadata filtering.
 */
export async function queryDocumentVectors({ query, tenantId, documentId, topK = 5 }) {
  const filter = buildTenantFilter(tenantId, documentId);
  const index = getPineconeIndex();
  const textField = getPineconeTextField();

  try {
    const response = await index.documents.search({
      scoreBy: [{ type: "embed", field: textField, query }],
      topK: Math.max(1, Math.min(Number(topK) || 5, 10)),
      filter,
      includeFields: ["tenantId", "documentId", "uploaderId", "filename", "chunkIndex", textField],
    });
    return (response?.matches || []).map((match) => {
      const fields = match.fields || match;
      return {
        id: match._id,
        score: match._score,
        metadata: {
          tenantId: fields.tenantId,
          documentId: fields.documentId,
          uploaderId: fields.uploaderId,
          filename: fields.filename,
          chunkIndex: fields.chunkIndex,
          text: fields[textField],
        },
      };
    });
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
      await index.documents.delete({ ids: ids.slice(i, i + 100) });
    }
  } catch (error) {
    if (error?.status === 404 || /404|not found/i.test(error?.message || "")) {
      return;
    }
    if (error?.status) throw error;
    throw serviceError(`Pinecone document cleanup failed: ${error?.message || "Unknown error"}`, 502);
  }
}
