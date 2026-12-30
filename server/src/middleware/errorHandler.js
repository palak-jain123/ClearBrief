import mongoose from 'mongoose';

export class HttpError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: 'Invalid resource ID format.' });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: 'Validation failed.', details });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      error: `A record with this ${field} already exists.`,
    });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  if (err.name === 'MongooseServerSelectionError' || err.name === 'MongoNotConnectedError') {
    return res.status(503).json({
      error:
        'Database is currently unavailable. Please verify MONGODB_URI is configured and MongoDB Atlas is reachable.',
    });
  }

  console.error('[ClearBrief Error]', err);
  const status = err.status || 500;
  return res.status(status).json({
    error:
      status === 500
        ? 'An unexpected server error occurred. Please try again.'
        : err.message,
  });
}
