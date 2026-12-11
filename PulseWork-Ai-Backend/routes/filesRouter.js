import { Router } from "express";
import { deleteDocument, listDocuments, uploadDocument } from "../controllers/documentQaController.js";
import requireAuth from "../middleware/authMiddleware.js";
import tenantContext from "../middleware/tenantContext.js";
import { pdfUpload, requireUploadFile } from "../middleware/uploadMiddleware.js";

const router = Router();
router.use(requireAuth);

router.get("/", tenantContext, listDocuments);
router.post("/upload", pdfUpload, requireUploadFile, tenantContext, uploadDocument);
router.delete("/:id", tenantContext, deleteDocument);

export default router;
