import { Router } from "express";
import { uploadFile, listFiles, downloadFile, deleteFile } from "../controllers/uploadController.js";
import upload, { requireUploadFile } from "../middleware/uploadMiddleware.js";
import requireAuth from "../middleware/authMiddleware.js";
import tenantContext from "../middleware/tenantContext.js";

const router = Router();
router.use(requireAuth);

router.get("/", tenantContext, listFiles);
router.post("/", upload, requireUploadFile, tenantContext, uploadFile);
router.get("/:id/download", tenantContext, downloadFile);
router.delete("/:id", tenantContext, deleteFile);

export default router;
