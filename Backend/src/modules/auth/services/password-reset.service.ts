import crypto from 'crypto';
import type { AuthDatabase } from '../../../config/database';
import { env } from '../../../config/env';
import { logger } from '../../../config/logger';
import { AppError, BadRequestError } from '../../../utils/app-error';
import { RequestMeta } from '../types/auth.types';
import { generateOpaqueToken, hashToken, normalizeEmail } from '../utils/token.utils';
import {
  ForgotPasswordInput,
  ResetPasswordInput,
  VerifyResetOtpInput,
} from '../validations/auth.validation';
import { EmailService, defaultEmailService } from './email.service';
import { PasswordService, defaultPasswordService } from './password.service';
import { TokenService } from './token.service';

export interface ForgotPasswordResult {
  sent: true;
  email: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}

export interface VerifyResetOtpResult {
  verified: true;
  resetToken: string;
  expiresInSeconds: number;
}

export interface ResetPasswordResult {
  reset: true;
}

function generateSixDigitOtp(): string {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

function hashOtp(email: string, otp: string): string {
  return crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(`${email}:${otp}`)
    .digest('hex');
}

function safeHexEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function createPasswordResetService(
  db: AuthDatabase,
  emailService: EmailService = defaultEmailService,
  passwordService: PasswordService = defaultPasswordService,
  tokenService?: TokenService,
) {
  const otpExpiresMs = env.PASSWORD_RESET_OTP_EXPIRES_MINUTES * 60 * 1000;
  const resetTokenExpiresMs = env.PASSWORD_RESET_RESET_TOKEN_EXPIRES_MINUTES * 60 * 1000;
  const resendCooldownMs = env.PASSWORD_RESET_RESEND_COOLDOWN_SECONDS * 1000;

  async function requestPasswordResetOtp(
    input: ForgotPasswordInput,
    meta?: RequestMeta,
  ): Promise<ForgotPasswordResult> {
    const email = normalizeEmail(input.email);
    const genericResponse: ForgotPasswordResult = {
      sent: true,
      email,
      expiresInSeconds: env.PASSWORD_RESET_OTP_EXPIRES_MINUTES * 60,
      resendAfterSeconds: env.PASSWORD_RESET_RESEND_COOLDOWN_SECONDS,
    };

    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, email: true, fullName: true, status: true },
    });

    // Always return the same response when account does not exist or is disabled to prevent enumeration
    if (!user || user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
      return genericResponse;
    }

    const latestPending = await db.passwordResetOtp.findFirst({
      where: { email, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
    });

    const now = Date.now();
    if (latestPending && now - latestPending.createdAt.getTime() < resendCooldownMs) {
      const remainingSeconds = Math.ceil(
        (resendCooldownMs - (now - latestPending.createdAt.getTime())) / 1000,
      );
      return {
        ...genericResponse,
        resendAfterSeconds: Math.max(1, remainingSeconds),
      };
    }

    // Invalidate previous active OTPs/reset tokens for this user
    await db.passwordResetOtp.updateMany({
      where: {
        userId: user.id,
        status: { in: ['PENDING', 'VERIFIED'] },
      },
      data: {
        status: 'INVALIDATED',
      },
    });

    const rawOtp = generateSixDigitOtp();
    const otpHash = hashOtp(email, rawOtp);
    const expiresAt = new Date(now + otpExpiresMs);

    const record = await db.passwordResetOtp.create({
      data: {
        userId: user.id,
        email,
        otpHash,
        attempts: 0,
        maxAttempts: env.PASSWORD_RESET_OTP_MAX_ATTEMPTS,
        status: 'PENDING',
        expiresAt,
        ipAddress: meta?.ipAddress?.slice(0, 64) ?? null,
        userAgent: meta?.userAgent?.slice(0, 512) ?? null,
      },
    });

    const delivered = await emailService.sendPasswordResetOtp({
      toEmail: email,
      toName: user.fullName,
      otpCode: rawOtp,
      expiresInMinutes: env.PASSWORD_RESET_OTP_EXPIRES_MINUTES,
    });

    if (!delivered) {
      await db.passwordResetOtp.update({
        where: { id: record.id },
        data: { status: 'INVALIDATED' },
      });
      logger.error(
        { recipientDomain: email.split('@')[1] ?? 'unknown' },
        'Password reset OTP email could not be delivered',
      );
      throw new AppError(
        502,
        'Unable to send the verification email right now. Please try again shortly.',
        'EMAIL_DELIVERY_FAILED',
      );
    }

    return genericResponse;
  }

  async function verifyPasswordResetOtp(
    input: VerifyResetOtpInput,
  ): Promise<VerifyResetOtpResult> {
    const email = normalizeEmail(input.email);
    const otp = input.otp.trim();

    const record = await db.passwordResetOtp.findFirst({
      where: { email, status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new BadRequestError(
        'Invalid or expired verification code. Please request a new code.',
        'INVALID_OR_EXPIRED_OTP',
      );
    }

    const now = new Date();
    if (record.expiresAt.getTime() <= now.getTime()) {
      await db.passwordResetOtp.update({
        where: { id: record.id },
        data: { status: 'EXPIRED' },
      });
      throw new BadRequestError(
        'This verification code has expired. Please request a new code.',
        'OTP_EXPIRED',
      );
    }

    if (record.attempts >= record.maxAttempts) {
      await db.passwordResetOtp.update({
        where: { id: record.id },
        data: { status: 'INVALIDATED' },
      });
      throw new AppError(
        429,
        'Too many invalid attempts. Please request a new verification code.',
        'OTP_MAX_ATTEMPTS_EXCEEDED',
      );
    }

    const expectedHash = hashOtp(email, otp);
    if (!safeHexEquals(record.otpHash, expectedHash)) {
      const nextAttempts = record.attempts + 1;
      const exhausted = nextAttempts >= record.maxAttempts;

      await db.passwordResetOtp.update({
        where: { id: record.id },
        data: {
          attempts: nextAttempts,
          ...(exhausted ? { status: 'INVALIDATED' } : {}),
        },
      });

      if (exhausted) {
        throw new AppError(
          429,
          'Too many invalid attempts. Please request a new verification code.',
          'OTP_MAX_ATTEMPTS_EXCEEDED',
        );
      }

      const remaining = record.maxAttempts - nextAttempts;
      throw new BadRequestError(
        `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        'INVALID_OTP',
      );
    }

    const resetToken = generateOpaqueToken(32);
    const resetTokenHash = hashToken(resetToken);
    const resetTokenExpiresAt = new Date(now.getTime() + resetTokenExpiresMs);

    const claimed = await db.passwordResetOtp.updateMany({
      where: {
        id: record.id,
        status: 'PENDING',
      },
      data: {
        status: 'VERIFIED',
        verifiedAt: now,
        resetTokenHash,
        resetTokenExpiresAt,
      },
    });

    if (claimed.count === 0) {
      throw new BadRequestError(
        'This verification code has already been used or replaced. Please request a new code.',
        'INVALID_OR_EXPIRED_OTP',
      );
    }

    return {
      verified: true,
      resetToken,
      expiresInSeconds: env.PASSWORD_RESET_RESET_TOKEN_EXPIRES_MINUTES * 60,
    };
  }

  async function resetPassword(input: ResetPasswordInput): Promise<ResetPasswordResult> {
    const resetTokenHash = hashToken(input.resetToken.trim());
    const record = await db.passwordResetOtp.findUnique({
      where: { resetTokenHash },
    });

    if (!record || record.status !== 'VERIFIED' || !record.resetTokenExpiresAt) {
      throw new BadRequestError(
        'Invalid or expired password reset session. Please start over.',
        'INVALID_RESET_TOKEN',
      );
    }

    const now = new Date();
    if (record.resetTokenExpiresAt.getTime() <= now.getTime()) {
      await db.passwordResetOtp.update({
        where: { id: record.id },
        data: { status: 'EXPIRED' },
      });
      throw new BadRequestError(
        'Your password reset session has expired. Please request a new verification code.',
        'RESET_TOKEN_EXPIRED',
      );
    }

    const user = await db.user.findUnique({
      where: { id: record.userId },
      select: { id: true, status: true },
    });

    if (!user || user.status === 'SUSPENDED' || user.status === 'DEACTIVATED') {
      throw new BadRequestError(
        'This account is unavailable for password reset.',
        'INVALID_RESET_TOKEN',
      );
    }

    const passwordHash = await passwordService.hash(input.newPassword);

    await db.$transaction(async (tx) => {
      const claimed = await tx.passwordResetOtp.updateMany({
        where: {
          id: record.id,
          status: 'VERIFIED',
          resetTokenExpiresAt: { gt: now },
        },
        data: {
          status: 'USED',
          usedAt: now,
        },
      });

      if (claimed.count === 0) {
        throw new BadRequestError(
          'This password reset link has already been used or expired.',
          'INVALID_RESET_TOKEN',
        );
      }

      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });

      await tx.passwordResetOtp.updateMany({
        where: {
          userId: user.id,
          status: { in: ['PENDING', 'VERIFIED'] },
        },
        data: {
          status: 'INVALIDATED',
        },
      });
    });

    if (tokenService) {
      await tokenService.revokeAllUserTokens(user.id, 'PASSWORD_RESET');
    }

    return { reset: true };
  }

  return {
    requestPasswordResetOtp,
    verifyPasswordResetOtp,
    resetPassword,
  };
}

export type PasswordResetService = ReturnType<typeof createPasswordResetService>;
