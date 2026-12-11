import { PDFParse } from "pdf-parse";

const serviceError = (message, status) => Object.assign(new Error(message), { status });

/**
 * Extracts plain text from a PDF buffer using pdf-parse v2.
 */
export async function extractPdfText(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw serviceError("Uploaded PDF file is empty", 400);
  }

  let parser;
  try {
    parser = new PDFParse({ data: buffer });
    const result = await parser.getText();
    const text = (result?.text || "").replace(/\s+/g, " ").trim();
    if (!text) {
      throw serviceError("Could not extract any readable text from this PDF", 400);
    }
    return text;
  } catch (error) {
    if (error?.status) throw error;
    throw serviceError("Could not parse the uploaded PDF file", 400);
  } finally {
    if (parser && typeof parser.destroy === "function") {
      await parser.destroy();
    }
  }
}

/**
 * Splits text into overlapping chunks, preferring word boundaries.
 */
export function chunkText(text, { chunkSize = 800, overlap = 150 } = {}) {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  if (chunkSize <= 0) throw new Error("chunkSize must be greater than 0");
  const safeOverlap = Math.max(0, Math.min(overlap, chunkSize - 1));

  const chunks = [];
  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(start + chunkSize, normalized.length);

    if (end < normalized.length) {
      const lastSpace = normalized.lastIndexOf(" ", end);
      if (lastSpace > start + Math.floor(chunkSize * 0.5)) {
        end = lastSpace;
      }
    }

    const slice = normalized.slice(start, end).trim();
    if (slice) chunks.push(slice);

    if (end >= normalized.length) break;
    const nextStart = end - safeOverlap;
    start = nextStart > start ? nextStart : end;
  }

  return chunks;
}
