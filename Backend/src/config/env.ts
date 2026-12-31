import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_NAME: z.string().min(1).default('BillSphere'),
  DATABASE_URL: z.string().optional(),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:3000'),
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),

  // Razorpay payment integration
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  // Customer payments stay off until Razorpay has enabled Route on the account.
  RAZORPAY_ROUTE_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true'),

  // Customer -> Business payments while Route is off.
  RAZORPAY_KEY_ID_BUSINESS_ADMIN: z.string().optional(),
  RAZORPAY_KEY_SECRET_BUSINESS_ADMIN: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET_BUSINESS_ADMIN: z.string().optional(),

  REDIS_URL: z.string().default('redis://localhost:6379'),
  ENABLE_REDIS: z
    .string()
    .optional()
    .transform((v) => v === 'true'),

  JWT_ACCESS_SECRET: z
    .string()
    .min(16, 'JWT_ACCESS_SECRET must be at least 16 characters')
    .default('dev-only-access-secret-replace-before-production-001'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16, 'JWT_REFRESH_SECRET must be at least 16 characters')
    .default('dev-only-refresh-secret-replace-before-production-002'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('1d'),
  JWT_REFRESH_REMEMBER_EXPIRES_IN: z.string().default('30d'),
  JWT_ISSUER: z.string().default('billsphere-auth'),
  JWT_AUDIENCE: z.string().default('billsphere-api'),

  COOKIE_DOMAIN: z.string().optional(),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === 'true'),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),

  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),

  INVITATION_EXPIRES_HOURS: z.coerce.number().int().min(1).max(720).default(72),

  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),
  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),

  BREVO_API_KEY: z.string().optional(),
  BREVO_SENDER_EMAIL: z.string().email().default('no-reply@billsphere.local'),
  BREVO_SENDER_NAME: z.string().default('BillSphere'),

  SMTP_HOST: z.string().optional(),
  SMTP_SERVER: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM_EMAIL: z.string().email().optional(),
  SMTP_FROM_NAME: z.string().default('BillSphere'),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),

  PASSWORD_RESET_OTP_EXPIRES_MINUTES: z.coerce.number().int().min(1).max(60).default(10),
  PASSWORD_RESET_OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  PASSWORD_RESET_RESET_TOKEN_EXPIRES_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
  PASSWORD_RESET_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(10).max(600).default(60),
  EXPIRY_CHECK_INTERVAL_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
  NOTIFICATION_TIMEZONE: z.string().min(1).default('Asia/Kolkata'),
  PAYMENT_FAILURE_ALERT_THRESHOLD: z.coerce.number().int().min(2).max(20).default(3),
  EMBED_NOTIFICATION_WORKER: z
    .string()
    .optional()
    .transform((v) => v !== 'false'),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_CALLBACK_URL: z
    .string()
    .url()
    .default('http://localhost:4000/api/v1/auth/google/callback'),

  SEED_ADMIN_EMAIL: z.string().email().optional(),
  SEED_ADMIN_PASSWORD: z.string().min(1).optional(),
  SEED_ADMIN_NAME: z.string().default('BillSphere'),
  SEED_ADMIN_PHONE: z.string().default('+91 97125896586'),
}).superRefine((data, ctx) => {

  const hasRazorpayKeyId = Boolean(data.RAZORPAY_KEY_ID?.trim());
  const hasRazorpayKeySecret = Boolean(data.RAZORPAY_KEY_SECRET?.trim());

  if (hasRazorpayKeyId !== hasRazorpayKeySecret) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['RAZORPAY_KEY_SECRET'],
      message: 'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be configured together.',
    });
  }

  const hasCustomerKeyId = Boolean(data.RAZORPAY_KEY_ID_BUSINESS_ADMIN?.trim());
  const hasCustomerKeySecret = Boolean(data.RAZORPAY_KEY_SECRET_BUSINESS_ADMIN?.trim());

  if (hasCustomerKeyId !== hasCustomerKeySecret) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['RAZORPAY_KEY_SECRET_BUSINESS_ADMIN'],
      message:
        'RAZORPAY_KEY_ID_BUSINESS_ADMIN and RAZORPAY_KEY_SECRET_BUSINESS_ADMIN must be configured together.',
    });
  }

  const hasUser = Boolean(data.SMTP_USER?.trim());
  const hasPass = Boolean(data.SMTP_PASS?.trim());
  const hasHost = Boolean((data.SMTP_HOST || data.SMTP_SERVER)?.trim());

  if (hasUser !== hasPass) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [hasUser ? 'SMTP_PASS' : 'SMTP_USER'],
      message: 'Both SMTP_USER and SMTP_PASS must be set together when configuring Brevo SMTP.',
    });
  }
  if ((hasUser || hasPass) && !hasHost) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['SMTP_HOST'],
      message: 'SMTP_HOST (or SMTP_SERVER) is required when SMTP credentials are configured.',
    });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Never print secret values in validation errors
  const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  throw new Error(`Invalid environment configuration:\n${issues.join('\n')}`);
}

export const env = parsed.data;

if (env.NODE_ENV === 'production') {
  if (
    env.JWT_ACCESS_SECRET.includes('change-me') ||
    env.JWT_ACCESS_SECRET.includes('dev-only') ||
    env.JWT_ACCESS_SECRET.length < 32
  ) {
    throw new Error('JWT_ACCESS_SECRET must be a strong secret (>= 32 chars) in production.');
  }
  if (
    env.JWT_REFRESH_SECRET.includes('change-me') ||
    env.JWT_REFRESH_SECRET.includes('dev-only') ||
    env.JWT_REFRESH_SECRET.length < 32
  ) {
    throw new Error('JWT_REFRESH_SECRET must be a strong secret (>= 32 chars) in production.');
  }
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct in production.');
  }
}

export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
