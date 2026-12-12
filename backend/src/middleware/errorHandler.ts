import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';

/** Base application error carrying HTTP status, machine-readable `code`, and optional details. */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: unknown
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/** Creates a 400 Bad Request error. */
export function badRequest(message: string, details?: unknown): AppError {
  return new AppError(400, 'BAD_REQUEST', message, details);
}

/** Creates a 401 Unauthorized error. */
export function unauthorized(message = 'Authentication required.'): AppError {
  return new AppError(401, 'UNAUTHORIZED', message);
}

/** Creates a 403 Forbidden error. */
export function forbidden(message = 'You do not have permission to perform this action.'): AppError {
  return new AppError(403, 'FORBIDDEN', message);
}

/** Creates a 404 Not Found error. */
export function notFound(message = 'Resource not found.'): AppError {
  return new AppError(404, 'NOT_FOUND', message);
}

/** Creates a 409 Conflict error. */
export function conflict(message: string, code = 'CONFLICT'): AppError {
  return new AppError(409, code, message);
}

interface PgLikeError {
  code?: string;
  constraint?: string;
  detail?: string;
}

function isPgError(err: unknown): err is PgLikeError {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as PgLikeError).code === 'string'
  );
}

/**
 * Global Express error-handling middleware.
 * Maps domain `AppError`s, Zod validation errors, PostgreSQL constraint codes
 * (`23505`, `23503`, `23514`, `22P02`), and malformed JSON into consistent API responses.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: details[0]?.message ?? 'Validation failed.',
      details,
    });
    return;
  }

  if (isPgError(err)) {
    if (err.code === '23505') {
      res.status(409).json({
        code: 'DUPLICATE_RESOURCE',
        message: 'A record with this unique identifier already exists.',
      });
      return;
    }

    if (err.code === '23503') {
      res.status(409).json({
        code: 'RESOURCE_IN_USE',
        message: 'This resource cannot be deleted because it has related records.',
      });
      return;
    }

    if (err.code === '23514') {
      res.status(409).json({
        code: 'CONSTRAINT_VIOLATION',
        message: 'Operation violates a database constraint.',
      });
      return;
    }

    if (err.code === '22P02') {
      res.status(400).json({
        code: 'INVALID_IDENTIFIER',
        message: 'Invalid identifier format.',
      });
      return;
    }
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      code: 'INVALID_JSON',
      message: 'Malformed JSON request body.',
    });
    return;
  }

  console.error('Unhandled error:', err);
  res.status(500).json({
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred.',
  });
}
