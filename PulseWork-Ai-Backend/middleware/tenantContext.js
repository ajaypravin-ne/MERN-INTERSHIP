import User from "../model/User.js";
import { ensureUserTenant } from "../services/tenantService.js";

export default async function tenantContext(req, res, next) {
  const user = await User.findById(req.user.id).select("tenantId");
  if (!user) return res.status(401).json({ message: "Account not found" });

  req.user.tenantId = await ensureUserTenant(user);
  return next();
}
