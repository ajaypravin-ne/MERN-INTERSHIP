import "dotenv/config";
import { connectDB, disconnectDB } from "../config/dbConfig.js";
import User from "../model/User.js";
import { ROLES, USER_ROLES } from "../utils/roles.js";

const [email, role, ...extra] = process.argv.slice(2);
if (!email || !USER_ROLES.includes(role) || extra.length) {
  console.error("Usage: npm run user:set-role -- <email> <user|manager|admin>");
  process.exit(1);
}

try {
  await connectDB();
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user) throw new Error("No account found for that email");

  if (user.role === ROLES.ADMIN && role !== ROLES.ADMIN && await User.countDocuments({ role: ROLES.ADMIN }) <= 1) {
    throw new Error("At least one admin account must remain");
  }

  user.role = role;
  await user.save();
  console.log(`Account role updated to ${role}`);
} catch (error) {
  console.error(`Could not update account role: ${error.message}`);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
