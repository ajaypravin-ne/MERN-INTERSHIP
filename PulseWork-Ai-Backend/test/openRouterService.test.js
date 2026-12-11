import assert from "node:assert/strict";
import { test } from "node:test";
import { generateDocumentAnswer } from "../services/openRouterService.js";

test("document answers use OpenRouter free routing with retrieved tenant content", async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.OPENROUTER_API_KEY;
  const originalModel = process.env.OPENROUTER_MODEL;
  process.env.OPENROUTER_API_KEY = "test-openrouter-key";
  process.env.OPENROUTER_MODEL = "openrouter/free";
  let requestUrl;
  let requestOptions;
  globalThis.fetch = async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: "The document is about safety. (manual.pdf)" } }] }),
    };
  };

  try {
    const answer = await generateDocumentAnswer({
      question: "What is this document about?",
      matches: [{
        metadata: {
          filename: "manual.pdf",
          chunkIndex: 2,
          text: "The manual describes workplace safety procedures.",
        },
      }],
    });

    assert.equal(requestUrl, "https://openrouter.ai/api/v1/chat/completions");
    assert.equal(requestOptions.headers.Authorization, "Bearer test-openrouter-key");
    const requestBody = JSON.parse(requestOptions.body);
    assert.equal(requestBody.model, "openrouter/free");
    assert.match(requestBody.messages[1].content, /What is this document about\?/);
    assert.match(requestBody.messages[1].content, /workplace safety procedures/);
    assert.equal(answer, "The document is about safety. (manual.pdf)");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = originalApiKey;
    if (originalModel === undefined) delete process.env.OPENROUTER_MODEL;
    else process.env.OPENROUTER_MODEL = originalModel;
  }
});

test("document answers report missing OpenRouter configuration clearly", async () => {
  const originalApiKey = process.env.OPENROUTER_API_KEY;
  delete process.env.OPENROUTER_API_KEY;

  try {
    await assert.rejects(
      generateDocumentAnswer({ question: "What is this about?", matches: [{ metadata: { text: "text" } }] }),
      { status: 503, message: /Set OPENROUTER_API_KEY/ }
    );
  } finally {
    if (originalApiKey !== undefined) process.env.OPENROUTER_API_KEY = originalApiKey;
  }
});

test("document answers surface free-model throttling with a retryable status", async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.OPENROUTER_API_KEY;
  process.env.OPENROUTER_API_KEY = "test-openrouter-key";
  globalThis.fetch = async () => ({ ok: false, status: 429 });

  try {
    await assert.rejects(
      generateDocumentAnswer({ question: "What is this about?", matches: [{ metadata: { text: "text" } }] }),
      { status: 503, message: /rate-limited/ }
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.OPENROUTER_API_KEY;
    else process.env.OPENROUTER_API_KEY = originalApiKey;
  }
});
