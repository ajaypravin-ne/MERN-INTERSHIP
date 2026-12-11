import { test } from "node:test";
import assert from "node:assert/strict";
import File from "../model/File.js";
import User from "../model/User.js";
import { Pinecone } from "@pinecone-database/pinecone";
import tenantContext from "../middleware/tenantContext.js";
import {
  buildTenantFilter,
  deleteDocumentVectors,
  queryDocumentVectors,
  upsertDocumentVectors,
} from "../services/pinecone.js";
import { chunkText, extractPdfText } from "../utils/textChunker.js";

function makePdf(text) {
  const escapedText = text.replace(/[\\()]/g, "\\$&");
  const stream = Buffer.from(`BT /F1 14 Tf 72 720 Td (${escapedText}) Tj ET`, "ascii");
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
  ];

  const parts = [Buffer.from("%PDF-1.4\n", "ascii")];
  const offsets = [0];
  let length = parts[0].length;
  for (const object of objects) {
    offsets.push(length);
    const bytes = Buffer.from(object, "ascii");
    parts.push(bytes);
    length += bytes.length;
  }

  offsets.push(length);
  const streamHeader = Buffer.from(`5 0 obj\n<< /Length ${stream.length} >>\nstream\n`, "ascii");
  const streamFooter = Buffer.from("\nendstream\nendobj\n", "ascii");
  parts.push(streamHeader, stream, streamFooter);
  length += streamHeader.length + stream.length + streamFooter.length;

  const xrefOffset = length;
  const xref = [
    "xref",
    "0 6",
    "0000000000 65535 f ",
    ...offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n `),
    `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`,
  ].join("\n");
  parts.push(Buffer.from(xref, "ascii"));
  return Buffer.concat(parts);
}

test("PDF text extraction feeds the overlapping chunker", async () => {
  const text = await extractPdfText(makePdf("PulseWork document retrieval test."));
  assert.match(text, /PulseWork document retrieval test/);
  const chunks = chunkText(`${"alpha ".repeat(20)}omega`, { chunkSize: 40, overlap: 10 });
  assert.ok(chunks.length > 1);
  assert.ok(chunks.some((chunk) => chunk.includes("omega")));
});

test("Pinecone document filters always isolate tenants", () => {
  assert.deepEqual(buildTenantFilter("tenant-one"), {
    tenantId: { $eq: "tenant-one" },
  });
  assert.deepEqual(buildTenantFilter("tenant-two", "document-123"), {
    tenantId: { $eq: "tenant-two" },
    documentId: { $eq: "document-123" },
  });
  assert.notDeepEqual(
    buildTenantFilter("tenant-one"),
    buildTenantFilter("tenant-two")
  );
  assert.throws(() => buildTenantFilter(" "), { status: 403 });
});

test("Pinecone integrated embedding search sends text and the authenticated tenant filter", async () => {
  const originalIndexMethod = Pinecone.prototype.index;
  const originalApiKey = process.env.PINECONE_API_KEY;
  const originalIndexName = process.env.PINECONE_INDEX;
  const originalNamespace = process.env.PINECONE_NAMESPACE;
  const originalTextField = process.env.PINECONE_TEXT_FIELD;
  let searchOptions;
  process.env.PINECONE_API_KEY = "test-key";
  process.env.PINECONE_INDEX = "test-index";
  process.env.PINECONE_NAMESPACE = "test-namespace";
  process.env.PINECONE_TEXT_FIELD = "embed";
  Pinecone.prototype.index = function () {
    return {
      documents: {
        search: async (options) => {
          searchOptions = options;
          return {
            matches: [{
              _id: "document-one::0",
              _score: 0.9,
              embed: "matching content",
              tenantId: "tenant-one",
              documentId: "document-one",
              uploaderId: "user-one",
              filename: "notes.pdf",
              chunkIndex: 0,
            }],
          };
        },
      },
    };
  };

  try {
    const matches = await queryDocumentVectors({
      query: "what are the notes about?",
      tenantId: "tenant-one",
      documentId: "document-one",
    });
    assert.deepEqual(searchOptions.scoreBy, [{
      type: "embed",
      field: "embed",
      query: "what are the notes about?",
    }]);
    assert.deepEqual(searchOptions.filter, {
      tenantId: { $eq: "tenant-one" },
      documentId: { $eq: "document-one" },
    });
    assert.deepEqual(matches[0].metadata, {
      tenantId: "tenant-one",
      documentId: "document-one",
      uploaderId: "user-one",
      filename: "notes.pdf",
      chunkIndex: 0,
      text: "matching content",
    });
  } finally {
    Pinecone.prototype.index = originalIndexMethod;
    if (originalApiKey === undefined) delete process.env.PINECONE_API_KEY;
    else process.env.PINECONE_API_KEY = originalApiKey;
    if (originalIndexName === undefined) delete process.env.PINECONE_INDEX;
    else process.env.PINECONE_INDEX = originalIndexName;
    if (originalNamespace === undefined) delete process.env.PINECONE_NAMESPACE;
    else process.env.PINECONE_NAMESPACE = originalNamespace;
    if (originalTextField === undefined) delete process.env.PINECONE_TEXT_FIELD;
    else process.env.PINECONE_TEXT_FIELD = originalTextField;
  }
});

test("Pinecone integrated embedding upserts text records and deletes document chunks", async () => {
  const originalIndexMethod = Pinecone.prototype.index;
  const originalApiKey = process.env.PINECONE_API_KEY;
  const originalIndexName = process.env.PINECONE_INDEX;
  const originalTextField = process.env.PINECONE_TEXT_FIELD;
  const calls = [];
  process.env.PINECONE_API_KEY = "test-key";
  process.env.PINECONE_INDEX = "test-index";
  process.env.PINECONE_TEXT_FIELD = "embed";
  Pinecone.prototype.index = function () {
    return {
      documents: {
        upsert: async (options) => calls.push({ operation: "upsert", options }),
        delete: async (options) => calls.push({ operation: "delete", options }),
      },
    };
  };

  try {
    await upsertDocumentVectors([{
      id: "document-one::0",
      text: "a PDF text chunk",
      metadata: { documentId: "document-one", tenantId: "tenant-one", chunkIndex: 0 },
    }]);
    await deleteDocumentVectors({ documentId: "document-one", chunkCount: 2 });

    assert.deepEqual(calls[0], {
      operation: "upsert",
      options: {
        documents: [{
          _id: "document-one::0",
          embed: "a PDF text chunk",
          documentId: "document-one",
          tenantId: "tenant-one",
          chunkIndex: 0,
        }],
      },
    });
    assert.deepEqual(calls[1], {
      operation: "delete",
      options: { ids: ["document-one::0", "document-one::1"] },
    });
  } finally {
    Pinecone.prototype.index = originalIndexMethod;
    if (originalApiKey === undefined) delete process.env.PINECONE_API_KEY;
    else process.env.PINECONE_API_KEY = originalApiKey;
    if (originalIndexName === undefined) delete process.env.PINECONE_INDEX;
    else process.env.PINECONE_INDEX = originalIndexName;
    if (originalTextField === undefined) delete process.env.PINECONE_TEXT_FIELD;
    else process.env.PINECONE_TEXT_FIELD = originalTextField;
  }
});

test("tenant context uses the tenant assigned to the account, not the token claim", async () => {
  const originalFindById = User.findById;
  const user = { _id: "64b000000000000000000001", tenantId: "authorized-tenant" };
  User.findById = () => ({ select: async () => user });

  try {
    const req = { user: { id: user._id, tenantId: "forged-tenant" } };
    const res = {
      status() { return this; },
      json(body) { this.body = body; return this; },
    };
    let continued = false;

    await tenantContext(req, res, () => { continued = true; });

    assert.equal(continued, true);
    assert.equal(req.user.tenantId, "authorized-tenant");
  } finally {
    User.findById = originalFindById;
  }
});

test("legacy default tenants are migrated to a private per-user tenant", async () => {
  const originalFindById = User.findById;
  const originalUpdateMany = File.updateMany;
  const userId = "64b000000000000000000002";
  const user = {
    _id: userId,
    tenantId: "default",
    async save() {},
  };
  let migratedFiles;
  User.findById = () => ({ select: async () => user });
  File.updateMany = async (...args) => { migratedFiles = args; };

  try {
    const req = { user: { id: userId, tenantId: "default" } };
    const res = {
      status() { return this; },
      json(body) { this.body = body; return this; },
    };

    await tenantContext(req, res, () => {});

    assert.equal(user.tenantId, `user-${userId}`);
    assert.equal(req.user.tenantId, `user-${userId}`);
    assert.deepEqual(migratedFiles[0], {
      uploadedBy: userId,
      tenantId: { $in: ["default", null] },
    });
  } finally {
    User.findById = originalFindById;
    File.updateMany = originalUpdateMany;
  }
});
