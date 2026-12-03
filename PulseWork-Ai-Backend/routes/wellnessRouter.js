import { Router } from "express";
import { getDashboard, getEmployee, queryWellness } from "../controllers/wellnessController.js";
import requireAuth from "../middleware/authMiddleware.js";
import validate from "../middleware/validate.js";
import { wellnessQuerySchema } from "../validators/wellnessSchemas.js";

const router = Router();

router.use(requireAuth);
router.get("/dashboard", getDashboard);
router.get("/employees/:id", getEmployee);
router.post("/query", validate(wellnessQuerySchema), queryWellness);

export default router;
