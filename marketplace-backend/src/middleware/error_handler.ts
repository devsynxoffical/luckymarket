import { NextFunction, Request, Response } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { sendError } from '../utils/api_response';

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function notFoundHandler(req: Request, res: Response): Response {
  return sendError(res, `Route not found: ${req.method} ${req.originalUrl}`, 404);
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  if (err instanceof AppError) {
    return sendError(res, err.message, err.statusCode, err.details);
  }
  if (err instanceof ZodError) {
    return sendError(res, 'Validation failed', 400, err.flatten());
  }
  if (err instanceof MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(
        res,
        'Uploaded file exceeds maximum allowed size limit',
        413,
      );
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return sendError(res, 'Too many images uploaded in a single request', 400);
    }
    return sendError(res, `Upload error: ${err.message}`, 400);
  }
  const message =
    env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err instanceof Error
        ? err.message
        : 'Internal server error';
  return sendError(res, message, 500);
}
