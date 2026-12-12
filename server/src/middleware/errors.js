export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function errors(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = err.status || 500;
  const message =
    err instanceof HttpError
      ? err.message
      : status === 400
        ? "Malformed request."
        : status === 413
          ? "Request too large."
          : "Service unavailable. Please try again.";
  res.status(status).json({ error: message });
}
