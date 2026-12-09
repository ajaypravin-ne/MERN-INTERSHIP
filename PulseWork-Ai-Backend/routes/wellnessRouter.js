import { Router } from "express";
import { getDashboard, getEmployee, queryWellness, listMyCheckIns, createCheckIn } from "../controllers/wellnessController.js";
import requireAuth from "../middleware/authMiddleware.js";
import requireRoles from "../middleware/requireRoles.js";
import validate from "../middleware/validate.js";
import { wellnessQuerySchema, checkInSchema } from "../validators/wellnessSchemas.js";
import { ACTIVITY_ROLES } from "../utils/roles.js";

const router = Router();
const requireWellnessViewer = requireRoles(...ACTIVITY_ROLES.VIEW_WELLNESS);

router.use(requireAuth);
router.get("/checkins/me", listMyCheckIns);
router.post("/checkins", validate(checkInSchema), createCheckIn);
router.get("/dashboard", requireWellnessViewer, getDashboard);
router.get("/employees/:id", requireWellnessViewer, getEmployee);
router.post("/query", requireWellnessViewer, validate(wellnessQuerySchema), queryWellness);

export default router;
