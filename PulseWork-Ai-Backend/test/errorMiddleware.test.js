import assert from "node:assert/strict";
import { test } from "node:test";
import logger from "../config/logger.js";
import { errorHandler } from "../middleware/errorMiddleware.js";

test("server errors stay generic in responses and redact secrets in logs", () => {
  const originalSecret = process.env.PINECONE_API_KEY;
  const originalLogError = logger.error;
  let loggedMetadata;
  process.env.PINECONE_API_KEY = "test-pinecone-secret";
  logger.error = (_message, metadata) => {
    loggedMetadata = metadata;
  };

  const response = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  try {
    errorHandler(
      Object.assign(new Error("Pinecone failed with key=test-pinecone-secret"), { status: 502, code: "UPSTREAM_ERROR" }),
      { method: "POST", originalUrl: "/api/files/upload?token=hidden" },
      response,
      () => {}
    );

    assert.equal(response.statusCode, 502);
    assert.deepEqual(response.body, { message: "Server error" });
    assert.equal(loggedMetadata.errorCode, "UPSTREAM_ERROR");
    assert.doesNotMatch(loggedMetadata.errorMessage, /test-pinecone-secret/);
    assert.match(loggedMetadata.errorMessage, /\[REDACTED\]/);
  } finally {
    logger.error = originalLogError;
    if (originalSecret === undefined) delete process.env.PINECONE_API_KEY;
    else process.env.PINECONE_API_KEY = originalSecret;
  }
});
