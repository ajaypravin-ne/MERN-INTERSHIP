import "dotenv/config";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Pinecone } from "@pinecone-database/pinecone";
import { getPineconeIndexName } from "./pinecone.js";

export async function createPineconeIndex() {
  const apiKey = process.env.PINECONE_API_KEY?.trim();
  const indexName = getPineconeIndexName();
  const dimension = Number(
    process.env.PINECONE_DIMENSION
      || process.env.GEMINI_EMBEDDING_DIMENSION
      || 3072
  );

  if (!apiKey) throw new Error("Set PINECONE_API_KEY in the backend environment.");
  if (!indexName) throw new Error("Set PINECONE_INDEX in the backend environment.");
  if (!Number.isInteger(dimension) || dimension < 1) {
    throw new Error("PINECONE_DIMENSION must be a positive integer.");
  }

  const pinecone = new Pinecone({ apiKey });
  const { indexes = [] } = await pinecone.indexes.list();
  const existingIndex = indexes.find((index) => index.name === indexName);

  if (existingIndex) {
    const index = await pinecone.indexes.describe(indexName);
    const vectorField = index.schema?.fields?._values;
    const currentDimension = vectorField?.type === "dense_vector"
      ? vectorField.dimension
      : index.dimension;
    if (currentDimension && currentDimension !== dimension) {
      throw new Error(
        `Pinecone index "${indexName}" uses dimension ${currentDimension}; configured embedding dimension is ${dimension}.`
      );
    }
    return { created: false, index };
  }

  const index = await pinecone.indexes.create({
    name: indexName,
    schema: {
      fields: {
        _values: { type: "dense_vector", dimension, metric: "cosine" },
      },
    },
    deployment: {
      deploymentType: "managed",
      cloud: process.env.PINECONE_CLOUD?.trim() || "aws",
      region: process.env.PINECONE_REGION?.trim() || "us-east-1",
    },
    waitUntilReady: true,
  });

  return { created: true, index };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { created, index } = await createPineconeIndex();
    console.info(`Pinecone index ${created ? "created" : "already exists"}: ${index.name}`);
  } catch (error) {
    console.error(`Could not configure Pinecone index: ${error.message}`);
    process.exitCode = 1;
  }
}
