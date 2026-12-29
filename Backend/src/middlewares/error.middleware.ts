import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { MulterError } from 'multer';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import { AppError } from '../utils/app-error';
import { isProduction } from '../config/env';
import { logger } from '../config/logger';

export function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof ZodError) {
    res.status(422).json({
      success: false,
      message: 'Validation failed. Please review the highlighted fields.',
      code: 'VALIDATION_ERROR',
      errors: err.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      })),
    });
    return;
  }

  if (
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: number }).status === 400 &&
    'type' in err &&
    (err as { type?: string }).type === 'entity.parse.failed'
  ) {
    res.status(400).json({
      success: false,
      message: 'Malformed JSON in request body.',
      code: 'INVALID_JSON',
    });
    return;
  }

  if (err instanceof MulterError) {
    const isTooLarge = err.code === 'LIMIT_FILE_SIZE';
    res.status(isTooLarge ? 413 : 400).json({
      success: false,
      message: isTooLarge
        ? 'Uploaded file exceeds the maximum allowed size of 2 MB.'
        : err.message || 'Invalid file upload request.',
      code: isTooLarge ? 'FILE_TOO_LARGE' : 'UPLOAD_ERROR',
    });
    return;
  }

  if (err instanceof TokenExpiredError) {
    res.status(401).json({
      success: false,
      message: 'Your session has expired. Please sign in again.',
      code: 'TOKEN_EXPIRED',
    });
    return;
  }

  if (err instanceof JsonWebTokenError) {
    res.status(401).json({
      success: false,
      message: 'Invalid authentication token.',
      code: 'INVALID_TOKEN',
    });
    return;
  }

  if (err instanceof AppError) {
    const payload: Record<string, unknown> = {
      success: false,
      message: err.message,
      code: err.code,
    };
    if (err.details) {
      payload.errors = err.details;
    }
    res.status(err.statusCode).json(payload);
    return;
  }

  // Unexpected error — never leak internal details or sensitive data
  logger.error(
    {
      method: req.method,
      path: req.path,
      errorName: err instanceof Error ? err.name : 'UnknownError',
      errorMessage: err instanceof Error ? err.message : String(err),
    },
    'Unhandled server error',
  );

  res.status(500).json({
    success: false,
    message: isProduction
      ? 'An unexpected error occurred. Please try again later.'
      : err instanceof Error
        ? err.message
        : 'Internal server error',
    code: 'INTERNAL_SERVER_ERROR',
  });
}
