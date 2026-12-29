import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import type { Pool } from 'pg';
import {
  AuthDatabase,
  database as defaultDatabase,
  postgresPool as defaultPostgresPool,
} from './config/database';
import { env, isTest } from './config/env';
import { logger } from './config/logger';
import { errorMiddleware } from './middlewares/error.middleware';
import { notFoundMiddleware } from './middlewares/not-found.middleware';
import {
  createAdminBusinessesRouter,
} from './modules/admin/businesses/businesses.routes';
import {
  AdminNotificationsService,
  createAdminNotificationsService,
} from './modules/admin/notifications/notifications.service';
import { createAdminNotificationsRouter } from './modules/admin/notifications/notifications.routes';
import {
  AdminBusinessesService,
  createAdminBusinessesService,
} from './modules/admin/businesses/businesses.service';
import {
  createAdminPlansRouter,
  createPublicPlansRouter,
} from './modules/admin/plans/plans.routes';
import {
  AdminPlansService,
  createAdminPlansService,
} from './modules/admin/plans/plans.service';
import { createSubscriptionRouter } from './modules/subscription/subscription.routes';
import {
  SubscriptionService,
  createSubscriptionService,
} from './modules/subscription/subscription.service';
import { createCreditNotesRouter, createInvoiceRouter } from './modules/invoice/invoice.routes';
import {
  InvoiceService,
  createInvoiceService,
} from './modules/invoice/invoice.service';
import { createAdminDashboardRouter } from './modules/admin-dashboard/admin-dashboard.routes';
import {
  AdminDashboardService,
  createAdminDashboardService,
} from './modules/admin-dashboard/admin-dashboard.service';
import { createBusinessDashboardRepository } from './modules/dashboard/dashboard.repository';
import { createBusinessDashboardRouter } from './modules/dashboard/dashboard.routes';
import {
  BusinessDashboardService,
  createBusinessDashboardService,
} from './modules/dashboard/dashboard.service';
import { createReportRepository } from './modules/reports/repositories/report.repository';
import { createReportRouter } from './modules/reports/routes/report.routes';
import {
  ReportService,
  createReportService,
} from './modules/reports/services/report.service';
import { createSettingsRepository } from './modules/settings/repositories/settings.repository';
import { createSettingsRouter } from './modules/settings/routes/settings.routes';
import {
  SettingsService,
  createSettingsService,
} from './modules/settings/services/settings.service';
import { UPLOADS_ROOT_DIR } from './modules/settings/utils/upload.utils';
import { createPaymentRepository } from './modules/payments/repositories/payment.repository';
import { createPaymentRouter } from './modules/payments/routes/payment.routes';
import {
  PaymentService,
  createPaymentService,
} from './modules/payments/services/payment.service';
import { createRefundRepository } from './modules/refunds/repositories/refund.repository';
import { createRefundRouter } from './modules/refunds/routes/refund.routes';
import {
  RefundService,
  createRefundService,
} from './modules/refunds/services/refund.service';
import { createAuthRouter } from './modules/auth/routes/auth.routes';
import { createAuthService } from './modules/auth/services/auth.service';
import {
  EmailService,
  defaultEmailService,
} from './modules/auth/services/email.service';
import {
  GoogleOAuthService,
  defaultGoogleOAuthService,
} from './modules/auth/services/google-oauth.service';
import { createInvitationService } from './modules/auth/services/invitation.service';
import { createPasswordResetService } from './modules/auth/services/password-reset.service';
import {
  PasswordService,
  defaultPasswordService,
} from './modules/auth/services/password.service';
import { createBusinessSettingsRepository } from './modules/business-settings/business-settings.repository';
import { createBusinessSettingsRouter } from './modules/business-settings/business-settings.routes';
import { createBusinessSettingsService } from './modules/business-settings/business-settings.service';
import { createTokenService } from './modules/auth/services/token.service';

export interface CreateAppOptions {
  database?: AuthDatabase;
  postgresPool?: Pool | null;
  adminDashboardService?: AdminDashboardService;
  businessDashboardService?: BusinessDashboardService;
  adminBusinessesService?: AdminBusinessesService;
  adminPlansService?: AdminPlansService;
  adminNotificationsService?: AdminNotificationsService;
  subscriptionService?: SubscriptionService;
  invoiceService?: InvoiceService;
  reportService?: ReportService;
  settingsService?: SettingsService;
  paymentService?: PaymentService;
  refundService?: RefundService;
  passwordService?: PasswordService;
  emailService?: EmailService;
  googleOAuthService?: GoogleOAuthService;
}

export function createApp(options: CreateAppOptions = {}): Application {
  const app = express();
  const db = options.database ?? defaultDatabase;
  const pgPool = options.postgresPool !== undefined ? options.postgresPool : defaultPostgresPool;
  const passwordService = options.passwordService ?? defaultPasswordService;
  const emailService = options.emailService ?? defaultEmailService;
  const googleOAuthService = options.googleOAuthService ?? defaultGoogleOAuthService;

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS policy.'));
      },
      credentials: true,
      // Lets the browser read the server's filename on file downloads.
      exposedHeaders: ['Content-Disposition'],
    }),
  );

  if (!isTest) {
    app.use(
      pinoHttp({
        logger,
        autoLogging: {
          ignore: (req) => req.url === '/health',
        },
      }),
    );
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // Serve validated local image uploads (profile photos & platform logos)
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      next();
    },
    express.static(UPLOADS_ROOT_DIR, { fallthrough: true, dotfiles: 'ignore' }),
  );

  // Health check
  app.get('/health', (_req, res) => {
    res.status(200).json({
      success: true,
      service: 'billsphere-backend',
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  });

  // Auth module composition
  const tokenService = createTokenService(db);
  const authService = createAuthService(db, passwordService, tokenService);
  const invitationService = createInvitationService(db, emailService);
  const passwordResetService = createPasswordResetService(
    db,
    emailService,
    passwordService,
    tokenService,
  );

  app.use(
    '/api/v1/auth',
    createAuthRouter(authService, invitationService, googleOAuthService, db, passwordResetService),
  );

  // Super Admin Dashboard API (mounted at both requested path and /api/v1 alias)
  const adminDashboardService =
    options.adminDashboardService ?? createAdminDashboardService(pgPool);
  const adminDashboardRouter = createAdminDashboardRouter(adminDashboardService, tokenService);
  app.use('/api/admin/dashboard', adminDashboardRouter);
  app.use('/api/v1/admin/dashboard', adminDashboardRouter);

  // Business Dashboard API (strictly scoped to authenticated req.auth.businessId)
  const businessDashboardService =
    options.businessDashboardService ??
    createBusinessDashboardService(createBusinessDashboardRepository(pgPool));
  const businessDashboardRouter = createBusinessDashboardRouter(
    businessDashboardService,
    tokenService,
    db,
  );
  app.use('/api/business/dashboard', businessDashboardRouter);
  app.use('/api/v1/business/dashboard', businessDashboardRouter);

  // Business Panel settings (own business and own password only)
  const businessSettingsRouter = createBusinessSettingsRouter(
    createBusinessSettingsService(
      createBusinessSettingsRepository(pgPool),
      db,
      tokenService,
      passwordService,
    ),
    tokenService,
    db,
  );
  app.use('/api/business/settings', businessSettingsRouter);
  app.use('/api/v1/business/settings', businessSettingsRouter);

  // Super Admin Business Management API (mounted at both requested path and /api/v1 alias)
  const adminBusinessesService =
    options.adminBusinessesService ?? createAdminBusinessesService(pgPool);
  const adminBusinessesRouter = createAdminBusinessesRouter(adminBusinessesService, tokenService);
  app.use('/api/admin/businesses', adminBusinessesRouter);
  app.use('/api/v1/admin/businesses', adminBusinessesRouter);

  // Super Admin Plan Management API (mounted at both requested path and /api/v1 alias)
  const adminPlansService = options.adminPlansService ?? createAdminPlansService(pgPool);
  const adminPlansRouter = createAdminPlansRouter(adminPlansService, tokenService);
  app.use('/api/admin/plans', adminPlansRouter);
  app.use('/api/v1/admin/plans', adminPlansRouter);

  // Public Plans API (read-only, returns active plans without internal subscriber metrics)
  const publicPlansRouter = createPublicPlansRouter(adminPlansService);
  app.use('/api/plans', publicPlansRouter);
  app.use('/api/v1/plans', publicPlansRouter);

  // Super Admin Subscription Management API (mounted at both requested path and /api/v1 alias)
  const subscriptionService = options.subscriptionService ?? createSubscriptionService(pgPool);
  const subscriptionRouter = createSubscriptionRouter(subscriptionService, tokenService);
  app.use('/api/admin/subscriptions', subscriptionRouter);
  app.use('/api/v1/admin/subscriptions', subscriptionRouter);

  // Super Admin Platform Invoice & Credit Note Management API
  const invoiceService = options.invoiceService ?? createInvoiceService(pgPool);
  const invoiceRouter = createInvoiceRouter(invoiceService, tokenService);
  const creditNotesRouter = createCreditNotesRouter(invoiceService, tokenService);
  app.use('/api/admin/invoices', invoiceRouter);
  app.use('/api/v1/admin/invoices', invoiceRouter);
  app.use('/api/admin/credit-notes', creditNotesRouter);
  app.use('/api/v1/admin/credit-notes', creditNotesRouter);

  // Super Admin Reports & Analytics API (no Redis/BullMQ — direct PostgreSQL aggregations + PDF/Excel/CSV exports)
  const reportService = options.reportService ?? createReportService(createReportRepository(pgPool));
  const reportRouter = createReportRouter(reportService, tokenService);
  app.use('/api/admin/reports', reportRouter);
  app.use('/api/v1/admin/reports', reportRouter);

  // Super Admin Settings API
  const settingsService =
    options.settingsService ??
    createSettingsService(createSettingsRepository(pgPool), passwordService);
  const settingsRouter = createSettingsRouter(settingsService, tokenService);
  app.use('/api/admin/settings', settingsRouter);
  app.use('/api/v1/admin/settings', settingsRouter);

  // Super Admin Refund Management (mounted before /payments so /payments/refunds resolves unambiguously)
  const refundService =
    options.refundService ?? createRefundService(createRefundRepository(pgPool));
  const refundRouter = createRefundRouter(refundService, tokenService);
  app.use('/api/admin/payments/refunds', refundRouter);
  app.use('/api/v1/admin/payments/refunds', refundRouter);

  // Super Admin Payment Management (Business Subscription Transactions only)
  const paymentService =
    options.paymentService ?? createPaymentService(createPaymentRepository(pgPool));
  const paymentRouter = createPaymentRouter(paymentService, tokenService);
  app.use('/api/admin/payments', paymentRouter);
  app.use('/api/v1/admin/payments', paymentRouter);

  // Super Admin Notifications & BullMQ/Redis/Brevo Monitoring API
  const adminNotificationsService =
    options.adminNotificationsService ?? createAdminNotificationsService(pgPool);
  const adminNotificationsRouter = createAdminNotificationsRouter(
    adminNotificationsService,
    tokenService,
  );
  app.use('/api/admin/notifications', adminNotificationsRouter);
  app.use('/api/v1/admin/notifications', adminNotificationsRouter);

  // Error handling
  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
