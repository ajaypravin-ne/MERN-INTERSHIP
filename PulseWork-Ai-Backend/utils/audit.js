import mongoose from "mongoose";
import AuditLog from "../model/AuditLog.js";

export async function recordAudit(req, { action, target, details = "" }) {
  if (!req?.user?.id || mongoose.connection.readyState !== 1) return;
  try {
    await AuditLog.create({
      actorId: req.user.id,
      actorRole: req.user.role,
      action,
      target,
      details,
    });
  } catch (error) {
    console.error("Could not write audit log:", error.message);
  }
}
