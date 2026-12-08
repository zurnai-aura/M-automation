import { randomUUID } from "node:crypto";
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function requestId(req, res, next) {
  req.requestId = randomUUID();
  res.setHeader("X-Request-Id", req.requestId);
  next();
}
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status =
    error instanceof HttpError
      ? error.status
      : error.type === "entity.parse.failed"
        ? 400
        : error.status === 413
          ? 413
          : 500;
  if (status === 500)
    console.error(
      JSON.stringify({
        requestId: req.requestId,
        message: "Internal request failure",
        errorType: error.name,
      }),
    );
  res
    .status(status)
    .json({
      error: {
        message:
          status === 500
            ? "Something went wrong. Please try again."
            : status === 400 && error.type === "entity.parse.failed"
              ? "Invalid JSON body"
              : status === 413
                ? "Request body too large"
                : error.message,
        requestId: req.requestId,
      },
    });
}
