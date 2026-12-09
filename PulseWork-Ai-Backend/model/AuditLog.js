import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actorRole: { type: String, required: true },
    action: { type: String, required: true, trim: true, maxlength: 80 },
    target: { type: String, required: true, trim: true, maxlength: 160 },
    details: { type: String, trim: true, maxlength: 240, default: "" },
  },
  { timestamps: true }
);

auditLogSchema.set("toJSON", {
  transform: (_doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("AuditLog", auditLogSchema);
