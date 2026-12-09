import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";
import { createServer } from "node:http";
import { EventEmitter } from "node:events";
import jwt from "jsonwebtoken";
import { io as createClient } from "socket.io-client";
import initializeSocket from "../config/socketConfig.js";
import logger from "../config/logger.js";
import RevokedToken from "../model/RevokedToken.js";
import requestLogger from "../middleware/requestLogger.js";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_secret_test_secret_test_secret_123";
process.env.CORS_ORIGINS = "http://localhost:5173";

let server;
let ioServer;
let client;

beforeEach(async () => {
  server = createServer();
  ioServer = initializeSocket(server);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
});

afterEach(async () => {
  client?.disconnect();
  client = undefined;
  jest.restoreAllMocks();
  if (ioServer) {
    await new Promise((resolve) => ioServer.close(resolve));
    ioServer = undefined;
  }
});

const connectWith = (token) => {
  const { port } = server.address();
  client = createClient(`http://127.0.0.1:${port}`, {
    auth: token ? { token } : {},
    reconnection: false,
    transports: ["websocket"],
  });
  return new Promise((resolve, reject) => {
    client.once("connect", resolve);
    client.once("connect_error", reject);
  });
};

const makeToken = () => jwt.sign(
  { id: "64b000000000000000000001", role: "user", jti: "socket-session" },
  process.env.JWT_SECRET,
  { expiresIn: "1h" }
);

describe("request logging", () => {
  test("logs method, path, status, and duration without query values", () => {
    const log = jest.spyOn(logger, "info").mockImplementation(() => logger);
    const response = new EventEmitter();
    response.statusCode = 200;
    const next = jest.fn();

    requestLogger(
      { method: "GET", path: "/api/health", originalUrl: "/api/health?token=secret" },
      response,
      next
    );
    response.emit("finish");

    expect(next).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("HTTP request completed", expect.objectContaining({
      method: "GET",
      path: "/api/health",
      statusCode: 200,
      durationMs: expect.any(Number),
    }));
    expect(log.mock.calls[0][1]).not.toHaveProperty("token");
  });
});

describe("Socket.IO authentication", () => {
  test("rejects connections without a token", async () => {
    await expect(connectWith()).rejects.toThrow("Authentication required");
  });

  test("rejects revoked tokens", async () => {
    jest.spyOn(RevokedToken, "findOne").mockImplementation(() => ({
      select() { return this; },
      lean: async () => ({ _id: "revoked" }),
    }));

    await expect(connectWith(makeToken())).rejects.toThrow("Session has been logged out");
  });

  test("connects authenticated users and attaches their identity", async () => {
    jest.spyOn(RevokedToken, "findOne").mockImplementation(() => ({
      select() { return this; },
      lean: async () => null,
    }));
    const token = makeToken();
    const connection = new Promise((resolve) => ioServer.once("connection", resolve));

    await connectWith(token);

    const socket = await connection;
    expect(socket.data.user).toEqual({
      id: "64b000000000000000000001",
      role: "user",
      jti: "socket-session",
    });
  });
});
