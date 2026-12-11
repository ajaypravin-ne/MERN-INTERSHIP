import "dotenv/config";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Pinecone } from "@pinecone-database/pinecone";
import { getPineconeEmbeddingModel, getPineconeIndexName, getPineconeTextField } from "./pinecone.js";

export async function createPineconeIndex() {
  const apiKey = process.env.PINECONE_API_KEY?.trim();
  const indexName = getPineconeIndexName();
  const textField = getPineconeTextField();
  const embeddingModel = getPineconeEmbeddingModel();
  const dimension = Number(process.env.PINECONE_EMBEDDING_DIMENSION || 768);

  if (!apiKey) throw new Error("Set PINECONE_API_KEY in the backend environment.");
  if (!indexName) throw new Error("Set PINECONE_INDEX in the backend environment.");
  if (!textField) throw new Error("Set PINECONE_TEXT_FIELD in the backend environment.");
  if (!embeddingModel) throw new Error("Set PINECONE_EMBEDDING_MODEL in the backend environment.");
  if (!Number.isInteger(dimension) || dimension < 1) {
    throw new Error("PINECONE_EMBEDDING_DIMENSION must be a positive integer.");
  }

  const pinecone = new Pinecone({ apiKey });
  const { indexes = [] } = await pinecone.indexes.list();
  const existingIndex = indexes.find((index) => index.name === indexName);

  if (existingIndex) {
    const index = await pinecone.indexes.describe(indexName);
    const field = index.schema?.fields?.[textField];
    if (
      field?.type !== "string"
      || field.embed?.model !== embeddingModel
      || (field.embed?.dimension && field.embed.dimension !== dimension)
    ) {
      throw new Error(
        `Pinecone index "${indexName}" must have an integrated embedding field "${textField}" using "${embeddingModel}" with dimension ${dimension}.`
      );
    }
    return { created: false, index };
  }

  const index = await pinecone.indexes.create({
    name: indexName,
    schema: {
      fields: {
        [textField]: {
          type: "string",
          embed: { model: embeddingModel, dimension },
        },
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
