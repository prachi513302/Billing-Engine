import crypto from 'crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import type { AuthDatabase } from '../../../config/database';
import { env } from '../../../config/env';
import { UnauthorizedError } from '../../../utils/app-error';
import {
  AccessTokenPayload,
  AccountType,
  RefreshTokenPayload,
  RequestMeta,
  UserRole,
} from '../types/auth.types';
import { hashToken, parseDurationToMs } from '../utils/token.utils';

export interface IssueTokensInput {
  userId: string;
  email: string;
  accountType: AccountType;
  role: UserRole;
  businessId: string | null;
  rememberMe: boolean;
  familyId?: string;
  meta?: RequestMeta;
}

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  refreshTokenRecordId: string;
  refreshExpiresAt: Date;
  familyId: string;
}

const ALLOWED_ACCOUNT_TYPES = new Set<AccountType>(['BUSINESS', 'CUSTOMER', 'SUPER_ADMIN']);
const ALLOWED_USER_ROLES = new Set<UserRole>([
  'BUSINESS_OWNER',
  'BUSINESS_MEMBER',
  'CUSTOMER',
  'SUPER_ADMIN',
]);
const JWT_ALGORITHM = 'HS256' as const;

export function createTokenService(db: AuthDatabase) {
  function signAccessToken(payload: Omit<AccessTokenPayload, 'type' | 'iss' | 'aud' | 'iat' | 'exp'>): string {
    const options: SignOptions = {
      algorithm: JWT_ALGORITHM,
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    };

    return jwt.sign({ ...payload, type: 'access' }, env.JWT_ACCESS_SECRET, options);
  }

  function verifyAccessToken(token: string): AccessTokenPayload {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: [JWT_ALGORITHM],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    if (typeof decoded !== 'object' || decoded === null) {
      throw new UnauthorizedError('Invalid access token payload.', 'INVALID_TOKEN');
    }

    const payload = decoded as AccessTokenPayload;

    if (
      payload.type !== 'access' ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.email !== 'string' ||
      !payload.email ||
      !ALLOWED_ACCOUNT_TYPES.has(payload.accountType) ||
      !ALLOWED_USER_ROLES.has(payload.role)
    ) {
      throw new UnauthorizedError('Invalid access token payload.', 'INVALID_TOKEN');
    }

    return payload;
  }

  function verifyRefreshToken(token: string): RefreshTokenPayload {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET, {
      algorithms: [JWT_ALGORITHM],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    if (typeof decoded !== 'object' || decoded === null) {
      throw new UnauthorizedError('Invalid refresh token payload.', 'INVALID_REFRESH_TOKEN');
    }

    const payload = decoded as RefreshTokenPayload;

    if (
      payload.type !== 'refresh' ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.jti !== 'string' ||
      !payload.jti ||
      typeof payload.familyId !== 'string' ||
      !payload.familyId
    ) {
      throw new UnauthorizedError('Invalid refresh token payload.', 'INVALID_REFRESH_TOKEN');
    }

    return payload;
  }

  async function issueTokenPair(input: IssueTokensInput): Promise<IssuedTokens> {
    const familyId = input.familyId ?? crypto.randomUUID();
    const tokenId = crypto.randomUUID();
    const durationStr = input.rememberMe
      ? env.JWT_REFRESH_REMEMBER_EXPIRES_IN
      : env.JWT_REFRESH_EXPIRES_IN;
    const refreshExpiresAt = new Date(Date.now() + parseDurationToMs(durationStr));

    const accessToken = signAccessToken({
      sub: input.userId,
      email: input.email,
      accountType: input.accountType,
      role: input.role,
      businessId: input.businessId,
    });

    const refreshToken = jwt.sign(
      {
        sub: input.userId,
        jti: tokenId,
        familyId,
        rememberMe: input.rememberMe,
        type: 'refresh',
      },
      env.JWT_REFRESH_SECRET,
      {
        algorithm: JWT_ALGORITHM,
        expiresIn: durationStr as SignOptions['expiresIn'],
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
      },
    );

    const tokenHash = hashToken(refreshToken);

    const created = await db.refreshToken.create({
      data: {
        id: tokenId,
        userId: input.userId,
        tokenHash,
        familyId,
        expiresAt: refreshExpiresAt,
        isRememberMe: input.rememberMe,
        userAgent: input.meta?.userAgent?.slice(0, 512) ?? null,
        ipAddress: input.meta?.ipAddress?.slice(0, 64) ?? null,
      },
    });

    return {
      accessToken,
      refreshToken,
      refreshTokenRecordId: created.id,
      refreshExpiresAt,
      familyId,
    };
  }

  async function rotateRefreshToken(
    rawRefreshToken: string,
    buildAccessClaims: (userId: string) => Promise<{
      email: string;
      accountType: AccountType;
      role: UserRole;
      businessId: string | null;
    }>,
    meta?: RequestMeta,
  ): Promise<IssuedTokens & { userId: string; rememberMe: boolean }> {
    const payload = verifyRefreshToken(rawRefreshToken);
    const tokenHash = hashToken(rawRefreshToken);

    const existing = await db.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (!existing || existing.userId !== payload.sub) {
      throw new UnauthorizedError('Refresh session is invalid.', 'INVALID_REFRESH_TOKEN');
    }

    // Reuse detection: if an already-revoked token is replayed, revoke the entire family!
    if (existing.revokedAt) {
      await db.refreshToken.updateMany({
        where: {
          familyId: existing.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
          revocationReason: 'TOKEN_REUSE_DETECTED',
        },
      });
      throw new UnauthorizedError(
        'Refresh token reuse detected. Please sign in again.',
        'REFRESH_TOKEN_REUSED',
      );
    }

    if (existing.expiresAt.getTime() <= Date.now()) {
      await db.refreshToken.update({
        where: { id: existing.id },
        data: {
          revokedAt: new Date(),
          revocationReason: 'TOKEN_EXPIRED',
        },
      });
      throw new UnauthorizedError('Refresh session expired. Please sign in again.', 'TOKEN_EXPIRED');
    }

    const claims = await buildAccessClaims(existing.userId);

    // Atomically claim the current refresh token so concurrent refresh calls cannot both rotate it.
    const claimed = await db.refreshToken.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
        revocationReason: 'ROTATED',
      },
    });

    if (claimed.count === 0) {
      await db.refreshToken.updateMany({
        where: {
          familyId: existing.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
          revocationReason: 'TOKEN_REUSE_DETECTED',
        },
      });
      throw new UnauthorizedError(
        'Refresh token reuse detected. Please sign in again.',
        'REFRESH_TOKEN_REUSED',
      );
    }

    const issued = await issueTokenPair({
      userId: existing.userId,
      email: claims.email,
      accountType: claims.accountType,
      role: claims.role,
      businessId: claims.businessId,
      rememberMe: existing.isRememberMe,
      familyId: existing.familyId,
      meta,
    });

    await db.refreshToken.update({
      where: { id: existing.id },
      data: {
        replacedByTokenId: issued.refreshTokenRecordId,
      },
    });

    return {
      ...issued,
      userId: existing.userId,
      rememberMe: existing.isRememberMe,
    };
  }

  async function revokeRefreshToken(rawRefreshToken: string, reason = 'LOGOUT'): Promise<void> {
    const trimmed = rawRefreshToken.trim();
    if (!trimmed) {
      return;
    }
    const tokenHash = hashToken(trimmed);
    await db.refreshToken.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
        revocationReason: reason,
      },
    });
  }

  async function revokeAllUserTokens(userId: string, reason = 'LOGOUT_ALL'): Promise<void> {
    await db.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
        revocationReason: reason,
      },
    });
  }

  return {
    signAccessToken,
    verifyAccessToken,
    verifyRefreshToken,
    issueTokenPair,
    rotateRefreshToken,
    revokeRefreshToken,
    revokeAllUserTokens,
  };
}

export type TokenService = ReturnType<typeof createTokenService>;
