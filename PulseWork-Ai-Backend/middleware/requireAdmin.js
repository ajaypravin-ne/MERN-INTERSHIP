import User from "../model/User.js";
import requireRoles from "./requireRoles.js";
import { ROLES } from "../utils/roles.js";

const hasAdminRole = requireRoles(ROLES.ADMIN);

export default async function requireAdmin(req, res, next) {
  let roleAuthorized = false;
  hasAdminRole(req, res, () => { roleAuthorized = true; });
  if (!roleAuthorized) return;

  const user = await User.findById(req.user.id).select("role");
  if (!user) return res.status(401).json({ message: "Account not found" });
  if (user.role !== ROLES.ADMIN) {
    return res.status(403).json({ message: "Admin access is required" });
  }

  next();
}
