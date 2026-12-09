import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import RevokedToken from "../model/RevokedToken.js";
import hashToken from "../utils/tokenHash.js";
import { USER_ROLES } from "../utils/roles.js";

export default async function socketAuth(socket, next) {
  const token = socket.handshake.auth?.token;
  if (typeof token !== "string" || !token) {
    return next(new Error("Authentication required"));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload.id || !payload.jti || !payload.exp || !USER_ROLES.includes(payload.role)) {
      return next(new Error("Invalid authentication token"));
    }
    if (process.env.NODE_ENV !== "test" && mongoose.connection.readyState !== 1) {
      return next(new Error("Authentication service unavailable"));
    }

    let revoked;
    try {
      revoked = await RevokedToken.findOne({ tokenHash: hashToken(token) }).select("_id").lean();
    } catch {
      return next(new Error("Authentication service unavailable"));
    }
    if (revoked) return next(new Error("Session has been logged out"));

    socket.data.user = { id: payload.id, role: payload.role, jti: payload.jti };
    return next();
  } catch (error) {
    return next(new Error(
      error?.name === "TokenExpiredError"
        ? "Authentication token expired"
        : "Invalid authentication token"
    ));
  }
}
