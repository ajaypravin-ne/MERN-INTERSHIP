import { Router } from "express";
import rateLimit from "express-rate-limit";
import { register, login, me, updateProfile, updatePassword, logout } from "../controllers/authController.js";
import validate from "../middleware/validate.js";
import requireAuth, { requireLogoutAuth } from "../middleware/authMiddleware.js";
import { registerSchema, loginSchema, profileUpdateSchema, passwordUpdateSchema } from "../validators/schemas.js";

const router = Router();

// Max 20 attempts per 15 minutes from one address (slows password guessing)
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { message: "Too many attempts. Try again later." } });

router.post("/register", limiter, validate(registerSchema), register);
router.post("/login", limiter, validate(loginSchema), login);
router.get("/me", requireAuth, me);
router.patch("/profile", requireAuth, validate(profileUpdateSchema), updateProfile);
router.patch("/password", requireAuth, validate(passwordUpdateSchema), updatePassword);
router.post("/logout", requireLogoutAuth, logout);

export default router;
