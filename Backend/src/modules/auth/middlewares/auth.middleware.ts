import { NextFunction, Request, RequestHandler, Response } from 'express';
import type { AuthDatabase } from '../../../config/database';
import { ForbiddenError, UnauthorizedError } from '../../../utils/app-error';
import { TokenService } from '../services/token.service';
import { AccountType, UserRole } from '../types/auth.types';
import { ACCESS_TOKEN_COOKIE } from '../utils/cookie.utils';

function extractAccessToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.length > 0) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const token = match?.[1]?.trim();
    if (!token) {
      throw new UnauthorizedError('Invalid authorization header format.', 'INVALID_TOKEN');
    }
    return token;
  }

  const cookieToken = req.cookies?.[ACCESS_TOKEN_COOKIE];
  if (typeof cookieToken === 'string' && cookieToken.trim().length > 0) {
    return cookieToken.trim();
  }

  return null;
}

export function createAuthenticateMiddleware(tokenService: TokenService): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const token = extractAccessToken(req);
      if (!token) {
        throw new UnauthorizedError('Authentication required.', 'MISSING_ACCESS_TOKEN');
      }

      const payload = tokenService.verifyAccessToken(token);
      req.auth = {
        userId: payload.sub,
        email: payload.email,
        accountType: payload.accountType,
        role: payload.role,
        businessId: payload.businessId ?? null,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function authorizeAccountTypes(...allowed: AccountType[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError('Authentication required.', 'UNAUTHORIZED'));
      return;
    }

    if (!allowed.includes(req.auth.accountType)) {
      next(
        new ForbiddenError(
          'Your account type is not permitted to access this resource.',
          'ACCOUNT_TYPE_FORBIDDEN',
        ),
      );
      return;
    }

    next();
  };
}

export function authorizeRoles(...allowed: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError('Authentication required.', 'UNAUTHORIZED'));
      return;
    }

    if (!allowed.includes(req.auth.role)) {
      next(
        new ForbiddenError(
          'You do not have the required role to perform this action.',
          'ROLE_FORBIDDEN',
        ),
      );
      return;
    }

    next();
  };
}

/**
 * Multi-tenant isolation guard: ensures the authenticated user belongs to the requested businessId.
 * Platform SUPER_ADMIN is kept separate and must use dedicated admin endpoints rather than tenant bypass.
 */
export function requireSameBusiness(paramName = 'businessId'): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError('Authentication required.', 'UNAUTHORIZED'));
      return;
    }

    const targetBusinessId = req.params[paramName];
    if (!targetBusinessId || !req.auth.businessId || req.auth.businessId !== targetBusinessId) {
      next(
        new ForbiddenError(
          'Access denied: you cannot access resources belonging to another business.',
          'CROSS_TENANT_ACCESS_DENIED',
        ),
      );
      return;
    }

    next();
  };
}

/**
 * Blocks suspended businesses from accessing protected business endpoints,
 * even if they still hold an unexpired access token.
 */
export function createRequireActiveBusinessMiddleware(db: AuthDatabase): RequestHandler {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.auth) {
        next(new UnauthorizedError('Authentication required.', 'UNAUTHORIZED'));
        return;
      }

      if (req.auth.accountType !== 'BUSINESS' || !req.auth.businessId) {
        next();
        return;
      }

      const business = await db.business.findUnique({ where: { id: req.auth.businessId } });
      if (!business) {
        next(new ForbiddenError('Associated business account not found.', 'BUSINESS_NOT_FOUND'));
        return;
      }

      if (business.status === 'SUSPENDED') {
        next(
          new ForbiddenError(
            'Your business account has been suspended. Please contact support.',
            'BUSINESS_SUSPENDED',
          ),
        );
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
