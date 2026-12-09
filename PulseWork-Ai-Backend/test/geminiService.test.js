import { test } from "node:test";
import assert from "node:assert/strict";
import { generateGeminiInsight } from "../services/geminiService.js";

const employee = {
  name: "Private Name",
  _id: "private-id",
  role: "Private Role",
  healthScore: 72,
  burnoutRisk: 45,
  workloadHours: 42,
  workloadBalance: 68,
  engagementScore: 80,
};

test("Gemini request uses anonymized team metrics and returns generated text", async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "test-key";
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return {
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [{ text: "Supportive suggestion." }] } }] }),
    };
  };

  try {
    const answer = await generateGeminiInsight("How can I support the team?", [employee]);
    const body = JSON.parse(request.options.body);
    const prompt = body.contents[0].parts[0].text;

    assert.equal(answer, "Supportive suggestion.");
    assert.match(request.url, /gemini-2\.5-flash:generateContent$/);
    assert.equal(request.options.headers["x-goog-api-key"], "test-key");
    assert.match(prompt, /Team member 1/);
    assert.match(prompt, /"burnoutRisk":45/);
    assert.doesNotMatch(prompt, /Private Name|private-id|Private Role/);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  }
});

test("Gemini reports a clear configuration error when the API key is missing", async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    await assert.rejects(
      generateGeminiInsight("Summarize the team", []),
      { message: /Set GEMINI_API_KEY/, status: 503 }
    );
  } finally {
    if (originalKey !== undefined) process.env.GEMINI_API_KEY = originalKey;
  }
});

test("Gemini upstream failures return a safe service error", async () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalFetch = globalThis.fetch;
  process.env.GEMINI_API_KEY = "test-key";
  globalThis.fetch = async () => ({ ok: false, status: 429 });
  try {
    await assert.rejects(
      generateGeminiInsight("Summarize the team", []),
      { message: /temporarily busy/, status: 503 }
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  }
});
