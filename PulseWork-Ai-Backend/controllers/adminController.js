import AuditLog from "../model/AuditLog.js";
import File from "../model/File.js";
import User from "../model/User.js";
import { recordAudit } from "../utils/audit.js";
import { ROLES } from "../utils/roles.js";

export async function listUsers(_req, res) {
  const users = await User.find().sort({ createdAt: -1 });
  res.json({ users });
}

export async function updateUserRole(req, res) {
  if (req.params.id === req.user.id && req.body.role !== ROLES.ADMIN) {
    return res.status(409).json({ message: "Ask another admin to change your role" });
  }

  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  if (user.role === ROLES.ADMIN && req.body.role !== ROLES.ADMIN) {
    const adminCount = await User.countDocuments({ role: ROLES.ADMIN });
    if (adminCount <= 1) {
      return res.status(409).json({ message: "At least one admin account must remain" });
    }
  }

  const previousRole = user.role;
  user.role = req.body.role;
  await user.save();

  await recordAudit(req, {
    action: "ROLE_UPDATED",
    target: user.email,
    details: `${previousRole} -> ${user.role}`,
  });

  res.json({ user });
}

export async function updateUserTenant(req, res) {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  const previousTenantId = user.tenantId;
  user.tenantId = req.body.tenantId;
  if (!previousTenantId || previousTenantId === "default") {
    await File.updateMany(
      { uploadedBy: user._id, tenantId: { $in: ["default", null] } },
      { $set: { tenantId: user.tenantId } }
    );
  }
  await user.save();

  await recordAudit(req, {
    action: "TENANT_UPDATED",
    target: user.email,
    details: `${previousTenantId} -> ${user.tenantId}`,
  });

  res.json({ user });
}

export async function deleteUser(req, res) {
  if (req.params.id === req.user.id) {
    return res.status(409).json({ message: "Ask another admin to remove your account" });
  }

  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  if (user.role === ROLES.ADMIN) {
    const adminCount = await User.countDocuments({ role: ROLES.ADMIN });
    if (adminCount <= 1) {
      return res.status(409).json({ message: "At least one admin account must remain" });
    }
  }

  await user.deleteOne();
  await recordAudit(req, {
    action: "USER_DELETED",
    target: user.email,
    details: `Removed ${user.role} account`,
  });

  res.json({ message: "User deleted" });
}

export async function listAuditLogs(_req, res) {
  const logs = await AuditLog.find()
    .sort({ createdAt: -1 })
    .limit(25)
    .populate("actorId", "name email role")
    .lean();

  res.json({
    logs: logs.map((entry) => ({
      id: entry._id.toString(),
      action: entry.action,
      target: entry.target,
      details: entry.details,
      actorRole: entry.actorRole,
      actorName: entry.actorId?.name || "System",
      actorEmail: entry.actorId?.email || "",
      createdAt: entry.createdAt,
    })),
  });
}
