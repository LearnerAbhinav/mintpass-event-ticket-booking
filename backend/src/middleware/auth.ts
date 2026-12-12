import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { forbidden, unauthorized } from './errorHandler.js';

export type UserRole = 'user' | 'admin';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

interface JwtPayloadShape {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

/**
 * Builds Express middleware for Bearer JWT verification and admin role authorization.
 */
export function createAuthMiddleware(jwtSecret: string) {
  /** Verifies the Bearer JWT token and attaches `req.user`. */
  function authenticate(req: Request, _res: Response, next: NextFunction): void {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(unauthorized('Missing or invalid Authorization header.'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(unauthorized('Missing access token.'));
      return;
    }

    try {
      const decoded = jwt.verify(token, jwtSecret) as JwtPayloadShape;
      if (!decoded.sub || !decoded.email || !decoded.role) {
        next(unauthorized('Invalid access token payload.'));
        return;
      }

      req.user = {
        id: decoded.sub,
        email: decoded.email,
        name: decoded.name,
        role: decoded.role,
      };
      next();
    } catch {
      next(unauthorized('Invalid or expired access token.'));
    }
  }

  /** Enforces `role === 'admin'` after `authenticate` has populated `req.user`. */
  function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    if (req.user.role !== 'admin') {
      next(forbidden('Admin privileges are required for this operation.'));
      return;
    }
    next();
  }

  return { authenticate, requireAdmin };
}
