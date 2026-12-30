import { rateLimit } from 'express-rate-limit';
import { env, isTest } from '../../../config/env';

const noopLimiter = (_req: unknown, _res: unknown, next: () => void) => next();

export const authRateLimiter = isTest
  ? noopLimiter
  : rateLimit({
      windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
      max: env.AUTH_RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        message: 'Too many authentication requests. Please try again later.',
        code: 'RATE_LIMIT_EXCEEDED',
      },
    });

export const loginRateLimiter = isTest
  ? noopLimiter
  : rateLimit({
      windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
      max: env.LOGIN_RATE_LIMIT_MAX,
      standardHeaders: true,
      legacyHeaders: false,
      skipSuccessfulRequests: true,
      message: {
        success: false,
        message: 'Too many failed login attempts. Please wait and try again.',
        code: 'LOGIN_RATE_LIMIT_EXCEEDED',
      },
    });

export const forgotPasswordRateLimiter = isTest
  ? noopLimiter
  : rateLimit({
      windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
      max: 5,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        message: 'Too many password reset requests. Please wait a while and try again.',
        code: 'RATE_LIMIT_EXCEEDED',
      },
    });

export const verifyOtpRateLimiter = isTest
  ? noopLimiter
  : rateLimit({
      windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
      max: 15,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        message: 'Too many verification attempts. Please wait and try again.',
        code: 'RATE_LIMIT_EXCEEDED',
      },
    });
