import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import RevokedToken from "../model/RevokedToken.js";
import hashToken from "../utils/tokenHash.js";
import { USER_ROLES } from "../utils/roles.js";

async function authenticate(req, res, next, allowRevoked = false) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Please log in first" });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload.id || !payload.jti || !payload.exp || !USER_ROLES.includes(payload.role)) {
      return res.status(401).json({ message: "Your session is invalid. Please log in again" });
    }

    if (process.env.NODE_ENV !== "test" && mongoose.connection.readyState !== 1) {
      return res.status(503).json({ message: "Authentication service unavailable" });
    }

    let revoked = null;
    try {
      revoked = await RevokedToken.findOne({ tokenHash: hashToken(token) }).select("_id").lean();
    } catch {
      return res.status(503).json({ message: "Authentication service unavailable" });
    }

    if (revoked && !allowRevoked) {
      return res.status(401).json({ message: "This session has been logged out" });
    }

    req.authToken = token;
    req.user = {
      id: payload.id,
      role: payload.role,
      tenantId: payload.tenantId || "default",
      jti: payload.jti,
      exp: payload.exp,
    };
  } catch (error) {
    if (error?.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Your session has expired. Please log in again" });
    }
    return res.status(401).json({ message: "Your session is invalid. Please log in again" });
  }
  return next();
}

// Put this before routes that need a logged-in user.
export default function requireAuth(req, res, next) {
  return authenticate(req, res, next, false);
}

// Logout permits an already-revoked token through only so repeated logout is idempotent.
export function requireLogoutAuth(req, res, next) {
  return authenticate(req, res, next, true);
}
