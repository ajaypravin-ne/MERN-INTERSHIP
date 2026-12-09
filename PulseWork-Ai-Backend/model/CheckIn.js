import mongoose from "mongoose";

const checkInSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    energy: { type: Number, required: true, min: 1, max: 5 },
    workload: { type: String, enum: ["Balanced", "Busy", "Overloaded"], required: true },
    note: { type: String, trim: true, maxlength: 240, default: "" },
  },
  { timestamps: true }
);

checkInSchema.set("toJSON", {
  transform: (_doc, ret) => {
    ret.id = ret._id;
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("CheckIn", checkInSchema);
