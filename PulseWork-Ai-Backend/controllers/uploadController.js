import fs from "fs/promises";
import path from "path";
import cloudinary, { configureCloudinary } from "../config/cloudinaryConfig.js";
import File from "../model/File.js";
import { uploadDir } from "../middleware/uploadMiddleware.js";
import { ACTIVITY_ROLES } from "../utils/roles.js";

function toCloudinaryError(error) {
  const httpCode = error?.http_code;
  if (httpCode === 401 || httpCode === 403) {
    return Object.assign(
      new Error(`Cloudinary rejected the request (HTTP ${httpCode}). Check that CLOUDINARY_API_KEY has upload/create permissions in Cloudinary Console.`),
      { status: 502 }
    );
  }
  if (httpCode && httpCode >= 400 && httpCode < 500) {
    return Object.assign(new Error(error.message || "Cloudinary upload failed"), { status: httpCode });
  }
  return error;
}

// POST /api/uploads   (form-data, field name "file")
export async function uploadFile(req, res) {
  if (!req.file) return res.status(400).json({ message: "Choose a file to upload" });
  if (!configureCloudinary()) return res.status(503).json({ message: "Cloudinary is not configured" });

  let uploaded;
  try {
    uploaded = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        { folder: "pulsework", resource_type: "auto" },
        (error, result) => error ? reject(error) : resolve(result)
      ).end(req.file.buffer);
    });
  } catch (error) {
    throw toCloudinaryError(error);
  }

  try {
    const file = await File.create({
      originalName: req.file.originalname,
      filename: uploaded.public_id,
      mimetype: req.file.mimetype,
      size: uploaded.bytes,
      publicId: uploaded.public_id,
      resourceType: uploaded.resource_type,
      url: uploaded.secure_url,
      uploadedBy: req.user.id,
      tenantId: req.user.tenantId,
    });
    res.status(201).json({ file });
  } catch (error) {
    await cloudinary.uploader.destroy(uploaded.public_id, { resource_type: uploaded.resource_type })
      .catch((cleanupError) => console.error("Could not remove unreferenced Cloudinary upload:", cleanupError.message));
    throw error;
  }
}

function fileScopeFilter(req, extra = {}) {
  const tenantFilter = { ...extra, tenantId: req.user.tenantId };
  if (ACTIVITY_ROLES.MANAGE_ALL_FILES.includes(req.user.role)) {
    return tenantFilter;
  }
  return { ...tenantFilter, uploadedBy: req.user.id };
}

// GET /api/uploads
export async function listFiles(req, res) {
  res.json({ files: await File.find(fileScopeFilter(req)).sort({ createdAt: -1 }) });
}

// GET /api/uploads/:id/download
export async function downloadFile(req, res) {
  const file = await File.findOne(fileScopeFilter(req, { _id: req.params.id }));
  if (!file) return res.status(404).json({ message: "File not found" });
  if (file.url) return res.redirect(file.url);
  res.download(path.join(uploadDir, file.filename), file.originalName);
}

// DELETE /api/uploads/:id
export async function deleteFile(req, res) {
  const file = await File.findOne(fileScopeFilter(req, { _id: req.params.id }));
  if (!file) return res.status(404).json({ message: "File not found" });
  if (file.publicId) {
    if (!configureCloudinary()) return res.status(503).json({ message: "Cloudinary is not configured" });
    try {
      await cloudinary.uploader.destroy(file.publicId, { resource_type: file.resourceType || "image" });
    } catch (error) {
      throw toCloudinaryError(error);
    }
  } else {
    await fs.unlink(path.join(uploadDir, file.filename)).catch((error) => {
      if (error.code !== "ENOENT") throw error;
    });
  }
  await file.deleteOne();
  res.json({ message: "File deleted" });
}
