import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDocumentAnswer } from "../services/documentAnswerService.js";

test("extractive document answers return retrieved passages with source filenames", () => {
  const answer = buildDocumentAnswer({
    matches: [
      { metadata: { filename: "guide.pdf", text: "First relevant passage." } },
      { metadata: { filename: "policy.pdf", text: "Second relevant passage." } },
    ],
  });

  assert.match(answer, /guide\.pdf/);
  assert.match(answer, /First relevant passage\./);
  assert.match(answer, /policy\.pdf/);
  assert.match(answer, /Second relevant passage\./);
});

test("extractive document answers explain when search finds no passages", () => {
  assert.match(buildDocumentAnswer({ matches: [] }), /could not find relevant information/);
  assert.match(buildDocumentAnswer({ matches: [{ metadata: {} }] }), /readable passages/);
});
