import { Router } from "express";
import { runTerminalCommand } from "../controllers/terminalController.js";
import requireAuth from "../middleware/authMiddleware.js";
import validate from "../middleware/validate.js";
import { terminalCommandSchema } from "../validators/wellnessSchemas.js";

const router = Router();

router.use(requireAuth);
router.post("/", validate(terminalCommandSchema), runTerminalCommand);

export default router;
