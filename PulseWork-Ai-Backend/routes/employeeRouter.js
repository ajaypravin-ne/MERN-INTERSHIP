import { Router } from "express";
import { listEmployees, getEmployee, getEmployeeSummary, createEmployee, updateEmployee, deleteEmployee } from "../controllers/employeeController.js";
import validate from "../middleware/validate.js";
import requireAuth from "../middleware/authMiddleware.js";
import requireAdmin from "../middleware/requireAdmin.js";
import requireRoles from "../middleware/requireRoles.js";
import { employeeSchema, employeeUpdateSchema } from "../validators/schemas.js";
import { ACTIVITY_ROLES } from "../utils/roles.js";

const router = Router();
const requireWellnessAccess = requireRoles(...ACTIVITY_ROLES.VIEW_WELLNESS);

router.use(requireAuth);

router.get("/", requireWellnessAccess, listEmployees);
router.get("/summary", requireWellnessAccess, getEmployeeSummary);
router.get("/:id", requireWellnessAccess, getEmployee);
router.post("/", requireAdmin, validate(employeeSchema), createEmployee);
router.patch("/:id", requireAdmin, validate(employeeUpdateSchema), updateEmployee);
router.delete("/:id", requireAdmin, deleteEmployee);

export default router;
