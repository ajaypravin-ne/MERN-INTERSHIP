import app from "./app.js";
import { createServer } from "node:http";
import { connectDB } from "./config/dbConfig.js";
import logger from "./config/logger.js";
import initializeSocket from "./config/socketConfig.js";

const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || "0.0.0.0";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET in .env must be at least 32 characters long.");
  process.exit(1);
}

try {
  await connectDB();
  const server = createServer(app);
  const io = initializeSocket(server);
  app.set("io", io);

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(PORT, HOST, () => {
      server.removeListener("error", reject);
      resolve();
    });
  });
  logger.info("PulseWork API started", { host: HOST, port: PORT });
} catch (err) {
  logger.error("Could not start PulseWork API", { errorName: err.name || "Error" });
  process.exit(1);
}
