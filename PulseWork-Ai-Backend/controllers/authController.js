import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import User from "../model/User.js";
import RevokedToken from "../model/RevokedToken.js";
import hashToken from "../utils/tokenHash.js";

export const signAccessToken = (user) =>
  jwt.sign(
    { id: user.id, role: user.role, tenantId: user.tenantId || "default", jti: crypto.randomUUID() },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );


// A fake hash so a wrong email takes as long as a wrong password (stops email guessing)
const dummyHash = bcrypt.hashSync("not-a-real-password", 12);

// POST /api/auth/register
export async function register(req, res) {
  const { name, email, password } = req.body;
  if (await User.exists({ email })) return res.status(409).json({ message: "An account with this email already exists", errors: { email: "Email already registered" } });

  const user = await User.create({
    name,
    email,
    password: await bcrypt.hash(password, 12),
  });
  res.status(201).json({ token: signAccessToken(user), user });
}

// POST /api/auth/login
export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select("+password");
  const ok = await bcrypt.compare(password, user ? user.password : dummyHash);
  if (!user || !ok) return res.status(401).json({ message: "Invalid email or password" });

  res.json({ token: signAccessToken(user), user });
}

// GET /api/auth/me  (needs a token)
export async function me(req, res) {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(401).json({ message: "Account not found" });
  res.json({ user });
}

// PATCH /api/auth/profile
export async function updateProfile(req, res) {
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { name: req.body.name },
    { returnDocument: "after", runValidators: true }
  );
  if (!user) return res.status(401).json({ message: "Account not found" });
  res.json({ user });
}

// PATCH /api/auth/password
export async function updatePassword(req, res) {
  const user = await User.findById(req.user.id).select("+password");
  if (!user) return res.status(401).json({ message: "Account not found" });

  const ok = await bcrypt.compare(req.body.currentPassword, user.password);
  if (!ok) return res.status(400).json({ message: "Current password is incorrect" });

  user.password = await bcrypt.hash(req.body.newPassword, 12);
  await user.save();
  res.json({ message: "Password updated successfully" });
}

// POST /api/auth/logout
export async function logout(req, res) {
  try {
    await RevokedToken.updateOne(
      { tokenHash: hashToken(req.authToken) },
      {
        $setOnInsert: {
          tokenHash: hashToken(req.authToken),
          jti: req.user.jti,
          userId: req.user.id,
          expiresAt: new Date(req.user.exp * 1000),
        },
      },
      { upsert: true }
    );
    await RevokedToken.deleteMany({ expiresAt: { $lte: new Date() } });
  } catch {
    return res.status(503).json({ message: "Could not revoke your session. Please try again." });
  }

  res.json({ message: "Logged out successfully" });
}
