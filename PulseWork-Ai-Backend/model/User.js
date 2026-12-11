import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { ROLES, USER_ROLES } from "../utils/roles.js";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false }, // never returned unless asked
    role: { type: String, enum: USER_ROLES, default: ROLES.USER },
    tenantId: { type: String, trim: true, lowercase: true, default: () => randomUUID(), index: true },
  },
  { timestamps: true }
);

// Send "id" instead of "_id" and hide internal fields
userSchema.set("toJSON", {
  transform: (_doc, ret) => { ret.id = ret._id; delete ret._id; delete ret.__v; delete ret.password; return ret; },
});

export default mongoose.model("User", userSchema);
