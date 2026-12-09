import logger from "../config/logger.js";

export default function requestLogger(req, res, next) {
  const startedAt = Date.now();

  res.once("finish", () => {
    const metadata = {
      method: req.method,
      path: req.originalUrl.split("?")[0],
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt,
    };

    if (res.statusCode >= 500) {
      logger.error("HTTP request failed", metadata);
    } else if (res.statusCode >= 400) {
      logger.warn("HTTP client error", metadata);
    } else {
      logger.info("HTTP request completed", metadata);
    }
  });

  next();
}
