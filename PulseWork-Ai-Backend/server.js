import app from "./app.js";
import { connectDB } from "./config/dbConfig.js";

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || "0.0.0.0";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET in .env must be at least 32 characters long.");
  process.exit(1);
}

try {
  await connectDB();
  app.listen(PORT, HOST, () => console.log(`PulseWork API running on http://localhost:${PORT}`));
} catch (err) {
  console.error("Could not start:", err.message);
  process.exit(1);
}
