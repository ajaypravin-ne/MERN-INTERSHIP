import File from "../model/File.js";

const LEGACY_TENANT_ID = "default";

export async function ensureUserTenant(user) {
  const normalized = typeof user.tenantId === "string" ? user.tenantId.trim().toLowerCase() : "";
  if (normalized && normalized !== LEGACY_TENANT_ID) {
    return normalized;
  }

  const tenantId = `user-${user._id.toString()}`;
  await File.updateMany(
    { uploadedBy: user._id, tenantId: { $in: [LEGACY_TENANT_ID, null] } },
    { $set: { tenantId } }
  );
  user.tenantId = tenantId;
  await user.save();
  return tenantId;
}
