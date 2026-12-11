import { Router } from "express";
import rateLimit from "express-rate-limit";
import { askDocumentQuestion } from "../controllers/documentQaController.js";
import requireAuth from "../middleware/authMiddleware.js";
import tenantContext from "../middleware/tenantContext.js";
import validate from "../middleware/validate.js";
import { askQuestionSchema } from "../validators/documentQaSchemas.js";

const router = Router();
const questionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  message: { message: "Too many document questions. Try again later." },
});

router.use(requireAuth);
router.post("/ask", questionLimiter, validate(askQuestionSchema), tenantContext, askDocumentQuestion);

export default router;
