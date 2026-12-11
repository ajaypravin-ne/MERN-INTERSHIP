import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";

const uploadDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "uploads");

const allowed = ["image/png", "image/jpeg", "image/webp", "application/pdf"];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req, file, cb) => {
    if (allowed.includes(file.mimetype)) return cb(null, true);
    cb(Object.assign(new Error("Only PNG, JPG, WEBP or PDF files are allowed"), { status: 400 }));
  },
});

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "application/pdf") return cb(null, true);
    cb(Object.assign(new Error("Only PDF documents are allowed"), { status: 400 }));
  },
}).single("file");

export function requireUploadFile(req, res, next) {
  if (!req.file) return res.status(400).json({ message: "Choose a file to upload." });
  return next();
}

export { uploadDir };
export default upload.single("file");
export { pdfUpload };
