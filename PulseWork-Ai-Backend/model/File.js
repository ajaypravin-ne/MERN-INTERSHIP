import mongoose from "mongoose";

// Metadata for files stored in Cloudinary.
const fileSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    filename: { type: String, required: true, unique: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
    publicId: { type: String },
    resourceType: { type: String },
    url: { type: String },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tenantId: { type: String, trim: true, lowercase: true, required: true, index: true },
    chunkCount: { type: Number, default: 0 },
    isRagDocument: { type: Boolean, default: false },
  },
  { timestamps: true }
);

fileSchema.set("toJSON", {
  transform: (_doc, ret) => { ret.id = ret._id; delete ret._id; delete ret.__v; delete ret.filename; return ret; },
});

export default mongoose.model("File", fileSchema);
