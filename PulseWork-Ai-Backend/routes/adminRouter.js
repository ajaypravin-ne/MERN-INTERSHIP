import { Router } from "express";
import { listUsers, updateUserRole, updateUserTenant, deleteUser, listAuditLogs } from "../controllers/adminController.js";
import requireAuth from "../middleware/authMiddleware.js";
import requireAdmin from "../middleware/requireAdmin.js";
import validate from "../middleware/validate.js";
import { tenantUpdateSchema, userRoleSchema } from "../validators/schemas.js";

const router = Router();
router.use(requireAuth, requireAdmin);

router.get("/users", listUsers);
router.patch("/users/:id/role", validate(userRoleSchema), updateUserRole);
router.patch("/users/:id/tenant", validate(tenantUpdateSchema), updateUserTenant);
router.delete("/users/:id", deleteUser);
router.get("/audit", listAuditLogs);

export default router;
