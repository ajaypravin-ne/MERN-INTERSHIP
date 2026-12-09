import mongoose from "mongoose";
import RevokedToken from "../model/RevokedToken.js";

// Prefer the Atlas-style variable; keep MONGO_URI as a local/legacy alias.
export async function connectDB() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) throw new Error("MONGODB_URI is missing in .env");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 }); // fail fast if MongoDB is not running
  await RevokedToken.deleteMany({ expiresAt: { $lte: new Date() } });
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
