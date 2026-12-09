import mongoose from "mongoose";

const wellnessActivitySchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, sparse: true },
    message: { type: String, required: true, trim: true, maxlength: 240 },
    severity: { type: String, enum: ["", "warning", "critical"], default: "" },
    occurredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

wellnessActivitySchema.set("toJSON", {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("WellnessActivity", wellnessActivitySchema);
