import crypto from "node:crypto";
import mongoose from "mongoose";
import cloudinary, { configureCloudinary } from "../config/cloudinaryConfig.js";
import File from "../model/File.js";
import { ACTIVITY_ROLES } from "../utils/roles.js";
import { deleteDocumentVectors, isPineconeConfigured, queryDocumentVectors, upsertDocumentVectors } from "../services/pinecone.js";
import { extractPdfText, chunkText } from "../utils/textChunker.js";
import { buildDocumentAnswer } from "../services/documentAnswerService.js";
import { generateGeminiDocumentAnswer, isGeminiConfigured } from "../services/geminiService.js";

const MAX_DOCUMENT_CHUNKS = 200;

function serviceError(message, status) {
  return Object.assign(new Error(message), { status });
}

function serializeDocument(file) {
  return {
    id: file._id.toString(),
    originalName: file.originalName,
    mimetype: file.mimetype,
    size: file.size,
    chunkCount: file.chunkCount,
    uploadedBy: file.uploadedBy.toString(),
    createdAt: file.createdAt,
  };
}

function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        folder: "pulsework/documents",
        public_id: crypto.randomUUID(),
        resource_type: "raw",
        type: "authenticated",
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result?.public_id) return reject(new Error("Cloudinary did not return an asset ID."));
        return resolve(result);
      }
    ).end(buffer);
  });
}

async function removeCloudinaryAsset(publicId) {
  return cloudinary.uploader.destroy(publicId, {
    invalidate: true,
    resource_type: "raw",
    type: "authenticated",
  });
}

function toPineconeDocuments({ documentId, tenantId, uploaderId, filename, chunks }) {
  return chunks.map((text, chunkIndex) => ({
    id: `${documentId}::${chunkIndex}`,
    metadata: {
      documentId,
      tenantId,
      uploaderId,
      filename,
      chunkIndex,
    },
    text,
  }));
}

export async function uploadDocument(req, res) {
  if (!req.file) return res.status(400).json({ message: "Choose a PDF document to upload." });
  if (req.file.buffer.subarray(0, 5).toString() !== "%PDF-") {
    return res.status(400).json({ message: "The uploaded file is not a valid PDF." });
  }
  if (!configureCloudinary()) return res.status(503).json({ message: "Cloudinary is not configured." });
  if (!isPineconeConfigured()) return res.status(503).json({ message: "Pinecone is not configured." });

  let cloudinaryAsset;
  let savedFile;
  let vectorsAttempted = false;
  try {
    const text = await extractPdfText(req.file.buffer);
    const chunks = chunkText(text);
    if (chunks.length === 0) throw serviceError("No readable text was found in the PDF.", 400);
    if (chunks.length > MAX_DOCUMENT_CHUNKS) {
      throw serviceError(`This PDF is too large to index. Limit it to ${MAX_DOCUMENT_CHUNKS} text chunks.`, 413);
    }

    cloudinaryAsset = await uploadToCloudinary(req.file.buffer);
    savedFile = await File.create({
      originalName: req.file.originalname,
      filename: cloudinaryAsset.public_id,
      mimetype: "application/pdf",
      size: req.file.size,
      publicId: cloudinaryAsset.public_id,
      resourceType: "raw",
      uploadedBy: req.user.id,
      tenantId: req.user.tenantId,
      chunkCount: chunks.length,
      isRagDocument: true,
    });

    vectorsAttempted = true;
    await upsertDocumentVectors(toPineconeDocuments({
      documentId: savedFile._id.toString(),
      tenantId: req.user.tenantId,
      uploaderId: req.user.id,
      filename: req.file.originalname,
      chunks,
    }));

    return res.status(201).json({
      message: "PDF uploaded and indexed successfully.",
      file: serializeDocument(savedFile),
    });
  } catch (error) {
    if (vectorsAttempted && savedFile) {
      try {
        await deleteDocumentVectors({
          documentId: savedFile._id.toString(),
          chunkCount: savedFile.chunkCount,
        });
      } catch (cleanupError) {
        console.error("Could not remove partially indexed document vectors:", cleanupError.message);
      }
    }
    if (savedFile) {
      try {
        await savedFile.deleteOne();
      } catch (cleanupError) {
        console.error("Could not remove document metadata after failed upload:", cleanupError.message);
      }
    }
    if (cloudinaryAsset?.public_id) {
      try {
        await removeCloudinaryAsset(cloudinaryAsset.public_id);
      } catch (cleanupError) {
        console.error("Could not remove Cloudinary asset after failed upload:", cleanupError.message);
      }
    }
    throw error;
  }
}

export async function listDocuments(req, res) {
  const documents = await File.find({
    tenantId: req.user.tenantId,
    isRagDocument: true,
  })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  res.set("Cache-Control", "no-store");
  return res.json({ files: documents.map(serializeDocument) });
}

export async function deleteDocument(req, res) {
  const filter = {
    _id: req.params.id,
    tenantId: req.user.tenantId,
    isRagDocument: true,
  };
  if (!ACTIVITY_ROLES.MANAGE_ALL_FILES.includes(req.user.role)) {
    filter.uploadedBy = req.user.id;
  }

  const file = await File.findOne(filter);
  if (!file) return res.status(404).json({ message: "Document not found." });

  await deleteDocumentVectors({
    documentId: file._id.toString(),
    chunkCount: file.chunkCount,
  });

  if (file.publicId) {
    const result = await removeCloudinaryAsset(file.publicId);
    if (result?.result === "error") {
      throw serviceError("Could not delete the document from Cloudinary.", 502);
    }
  }

  await file.deleteOne();
  return res.json({ message: "Document and its vectors were deleted." });
}

export async function askDocumentQuestion(req, res) {
  const { question, documentId } = req.body;
  if (documentId) {
    if (!mongoose.isValidObjectId(documentId)) {
      return res.status(400).json({ message: "Select a valid document." });
    }
    const document = await File.findOne({ _id: documentId, isRagDocument: true })
      .select("_id tenantId")
      .lean();
    if (!document) return res.status(404).json({ message: "Document not found." });
    if (document.tenantId?.toLowerCase() !== String(req.user.tenantId || "").toLowerCase()) {
      return res.status(403).json({ message: "You do not have access to this document." });
    }
  }

  const matches = await queryDocumentVectors({
    query: question,
    tenantId: req.user.tenantId,
    documentId,
    topK: 5,
  });
  const authorizedMatches = matches.filter((match) =>
    match.metadata?.tenantId === req.user.tenantId
    && (!documentId || match.metadata?.documentId === documentId)
    && typeof match.metadata?.text === "string"
  );

  let answer;
  if (authorizedMatches.length > 0 && isGeminiConfigured()) {
    try {
      answer = await generateGeminiDocumentAnswer({ question, matches: authorizedMatches });
    } catch {
      answer = buildDocumentAnswer({ matches: authorizedMatches });
    }
  } else {
    answer = buildDocumentAnswer({ matches: authorizedMatches });
  }

  const sources = [...new Set(authorizedMatches.map((match) => match.metadata.filename).filter(Boolean))];

  return res.json({
    answer,
    sources,
    retrievedChunks: authorizedMatches.length,
  });
}
