import logger from "../config/logger.js";

export const notFound = (req, res) => res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });

function safeErrorMessage(error) {
  let message = typeof error.message === "string" ? error.message : "Unknown server error";
  const secretVariableNames = [
    "JWT_SECRET",
    "MONGODB_URI",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
    "GEMINI_API_KEY",
    "PINECONE_API_KEY",
    "OPENROUTER_API_KEY",
  ];

  for (const name of secretVariableNames) {
    const secret = process.env[name];
    if (secret) message = message.replaceAll(secret, "[REDACTED]");
  }

  return message
    .replace(/((?:api[_-]?key|access[_-]?token|token|secret|password|authorization)\s*[:=]\s*)[^\s,;]+/gi, "$1[REDACTED]")
    .slice(0, 500);
}

// One place that turns every error into a clean JSON answer
export const errorHandler = (err, req, res, _next) => {
  let status = err.status || 500;
  let message = err.message || "Something went wrong";

  if (err.name === "CastError") { status = 400; message = "Invalid id"; }
  else if (err.name === "ValidationError") { status = 400; message = Object.values(err.errors).map((e) => e.message).join(", "); }
  else if (err.code === 11000) { status = 409; message = "That value is already in use"; }
  else if (err.name === "MulterError") { status = 400; message = err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 5 MB)" : err.message; }
  else if (err.type === "entity.parse.failed") { status = 400; message = "Invalid JSON"; }
  else if (err.message === "Not allowed by CORS") status = 403;

  const logData = {
    method: req.method,
    path: req.originalUrl.split("?")[0],
    statusCode: status,
    errorName: err.name || "Error",
  };
  if (status >= 500) {
    const errorCode = typeof err.code === "string" && /^[A-Z0-9_-]{1,40}$/i.test(err.code)
      ? err.code
      : undefined;
    logger.error("Request failed", {
      ...logData,
      errorMessage: safeErrorMessage(err),
      ...(errorCode && { errorCode }),
    });
    message = "Server error";
  } else {
    logger.warn("Request rejected", logData);
  }
  res.status(status).json({ message });
};
