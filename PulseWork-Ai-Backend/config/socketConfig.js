import { Server } from "socket.io";
import logger from "./logger.js";
import { isOriginAllowed } from "./corsConfig.js";
import socketAuth from "../middleware/socketAuth.js";

export default function initializeSocket(server) {
  const io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) return callback(null, true);
        callback(new Error("Not allowed by CORS"));
      },
      credentials: true,
    },
  });

  io.use(socketAuth);
  io.on("connection", (socket) => {
    logger.info("Authenticated socket connected", {
      userId: socket.data.user.id,
      role: socket.data.user.role,
    });

    socket.on("disconnect", (reason) => {
      logger.info("Socket disconnected", {
        userId: socket.data.user.id,
        reason,
      });
    });
  });

  return io;
}
