import mongoose from "mongoose";

const wellnessEmployeeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    role: { type: String, required: true, trim: true, maxlength: 80 },
    team: { type: String, required: true, trim: true, maxlength: 80 },
    healthScore: { type: Number, required: true, min: 0, max: 100 },
    burnoutRisk: { type: Number, required: true, min: 0, max: 100 },
    workloadHours: { type: Number, required: true, min: 0, max: 100 },
    workloadBalance: { type: Number, required: true, min: 0, max: 100 },
    engagementScore: { type: Number, required: true, min: 0, max: 100 },
    weeklyBalance: {
      type: [{ type: Number, min: 0, max: 100 }],
      validate: { validator: (values) => values.length === 7, message: "weeklyBalance must have seven daily scores" },
      required: true,
    },
    status: { type: String, enum: ["Healthy", "Monitor", "Needs support"], required: true },
    recommendation: { type: String, required: true, trim: true, maxlength: 500 },
    lastActive: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

wellnessEmployeeSchema.set("toJSON", {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model("WellnessEmployee", wellnessEmployeeSchema);
