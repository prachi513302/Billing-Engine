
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
import { ForbiddenError } from './utils/app-error';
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
import { createAdminCompanySubscriptionsRouter } from './modules/admin/company-subscriptions/company-subscriptions.routes';
import {
  AdminCompanySubscriptionsService,
  createAdminCompanySubscriptionsService,
} from './modules/admin/company-subscriptions/company-subscriptions.service';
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
import { createCustomerPortalRepository } from './modules/customer-portal/customer-portal.repository';
import { createCustomerPortalRouter } from './modules/customer-portal/customer-portal.routes';
import {
  CustomerPortalService,
  createCustomerPortalService,
} from './modules/customer-portal/customer-portal.service';
import { createTokenService } from './modules/auth/services/token.service';
import { createOfferingsRepository } from './modules/offerings/offerings.repository';
import { createOfferingsRouter } from './modules/offerings/offerings.routes';
import { createOfferingsService } from './modules/offerings/offerings.service';
import { createStorefrontRepository } from './modules/storefront/storefront.repository';
import { createCompanyDirectoryRouter, createStorefrontRouter } from './modules/storefront/storefront.routes';
import {
  StorefrontService,
  createStorefrontService,
} from './modules/storefront/storefront.service';
import { createRazorpayRouteRouter } from './modules/razorpay-route/razorpay-route.routes';
import { createCheckoutRepository } from './modules/checkout/checkout.repository';
import {
  createBusinessCustomersRouter,
  createPurchaseCheckoutRouter,
  createRouteAccountRouter,
  createSubscriptionCheckoutRouter,
  createWebhookRouter,
} from './modules/checkout/checkout.routes';
import { createWebhookService } from './modules/checkout/checkout.service';
import { createCustomerPlanChangeService } from './modules/plan-change/customer-plan-change.service';
import { createStaffGate } from './modules/plan-change/entitlements';
import {
  createCustomerPlanCatalogRouter,
  createCustomerPlanChangeRouter,
  createPlatformPlanChangeRouter,
  createReconciliationRouter,
} from './modules/plan-change/plan-change.routes';
import { createPlatformPlanChangeService } from './modules/plan-change/platform-plan-change.service';
import { createReconciliationService } from './modules/plan-change/reconciliation.service';
import { createPurchaseCheckoutService } from './modules/checkout/purchase-checkout.service';
import { createSubscriptionCheckoutService } from './modules/checkout/subscription-checkout.service';

export interface CreateAppOptions {
  database?: AuthDatabase;
  postgresPool?: Pool | null;
  adminDashboardService?: AdminDashboardService;
  businessDashboardService?: BusinessDashboardService;
  customerPortalService?: CustomerPortalService;
  adminBusinessesService?: AdminBusinessesService;
  adminCompanySubscriptionsService?: AdminCompanySubscriptionsService;
  adminPlansService?: AdminPlansService;
  adminNotificationsService?: AdminNotificationsService;
  subscriptionService?: SubscriptionService;
  /** Off by default: only an admin sets a business's Linked Account. */
  razorpayOwnerOnboarding?: boolean;
  invoiceService?: InvoiceService;
  reportService?: ReportService;
  settingsService?: SettingsService;
  paymentService?: PaymentService;
  refundService?: RefundService;
  storefrontService?: StorefrontService;
  passwordService?: PasswordService;
  emailService?: EmailService;
  googleOAuthService?: GoogleOAuthService;
}

export function createApp(options: CreateAppOptions = {}): Application {
  const app = express();

  const db = options.database ?? defaultDatabase;
  const pgPool =
    options.postgresPool !== undefined
      ? options.postgresPool
      : defaultPostgresPool;

  const passwordService = options.passwordService ?? defaultPasswordService;
  const emailService = options.emailService ?? defaultEmailService;
  const googleOAuthService =
    options.googleOAuthService ?? defaultGoogleOAuthService;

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

        callback(
          new ForbiddenError(
            'Origin not allowed by CORS policy.',
            'CORS_ORIGIN_DENIED',
          ),
        );
      },
      credentials: true,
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

  // Webhook signatures are computed over the exact bytes, so this must come before the JSON parser.
  app.use(
    ['/api/webhooks/razorpay', '/api/v1/webhooks/razorpay'],
    express.raw({ type: () => true, limit: '1mb' }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // Serve validated local image uploads
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      next();
    },
    express.static(UPLOADS_ROOT_DIR, {
      fallthrough: true,
      dotfiles: 'ignore',
    }),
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

  // Staff may use business routes only within the business's plan.
  app.use(['/api/business', '/api/v1/business'], createStaffGate(pgPool, tokenService));

  // Business Razorpay Route linked-account onboarding
  const razorpayRouteRouter = createRazorpayRouteRouter(
    tokenService,
    db,
    { allowOwnerCreate: options.razorpayOwnerOnboarding },
  );

  app.use('/api/business/razorpay', razorpayRouteRouter);
  app.use('/api/v1/business/razorpay', razorpayRouteRouter);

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
    createAuthRouter(
      authService,
      invitationService,
      googleOAuthService,
      db,
      passwordResetService,
    ),
  );

  // Super Admin Dashboard API
  const adminDashboardService =
    options.adminDashboardService ?? createAdminDashboardService(pgPool);

  const adminDashboardRouter = createAdminDashboardRouter(
    adminDashboardService,
    tokenService,
  );

  app.use('/api/admin/dashboard', adminDashboardRouter);
  app.use('/api/v1/admin/dashboard', adminDashboardRouter);

  // Business Dashboard API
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

  // Business Panel settings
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

  // Customer Portal API (strictly CUSTOMER-scoped)
  const customerPortalService =
    options.customerPortalService ??
    createCustomerPortalService(
      createCustomerPortalRepository(pgPool),
      db,
      tokenService,
      passwordService,
    );
  const customerPortalRouter = createCustomerPortalRouter(
    customerPortalService,
    tokenService,
  );
  app.use('/api/customer', customerPortalRouter);
  app.use('/api/v1/customer', customerPortalRouter);

  // Business Panel offerings
  const offeringsRouter = createOfferingsRouter(
    createOfferingsService(createOfferingsRepository(pgPool)),
    tokenService,
    db,
  );

  app.use('/api/business/offerings', offeringsRouter);
  app.use('/api/v1/business/offerings', offeringsRouter);

  // Super Admin Business Management API
  const adminBusinessesService =
    options.adminBusinessesService ?? createAdminBusinessesService(pgPool);

  const adminBusinessesRouter = createAdminBusinessesRouter(
    adminBusinessesService,
    tokenService,
  );

  app.use('/api/admin/businesses', adminBusinessesRouter);
  app.use('/api/v1/admin/businesses', adminBusinessesRouter);

  // Super Admin Company Subscription Overview API (business-to-customer sales, read-only)
  const companySubscriptionsRouter = createAdminCompanySubscriptionsRouter(
    options.adminCompanySubscriptionsService ?? createAdminCompanySubscriptionsService(pgPool),
    tokenService,
  );

  app.use('/api/admin/company-subscriptions', companySubscriptionsRouter);
  app.use('/api/v1/admin/company-subscriptions', companySubscriptionsRouter);

  // Super Admin Plan Management API
  const adminPlansService =
    options.adminPlansService ?? createAdminPlansService(pgPool);

  const adminPlansRouter = createAdminPlansRouter(
    adminPlansService,
    tokenService,
  );

  app.use('/api/admin/plans', adminPlansRouter);
  app.use('/api/v1/admin/plans', adminPlansRouter);

  // Public Plans API
  const publicPlansRouter = createPublicPlansRouter(adminPlansService);

  app.use('/api/plans', publicPlansRouter);
  app.use('/api/v1/plans', publicPlansRouter);

  // Public Business Storefront API
  const storefrontService =
    options.storefrontService ??
    createStorefrontService(createStorefrontRepository(pgPool), authService);

  const storefrontRouter = createStorefrontRouter(
    storefrontService,
    tokenService,
  );

  app.use('/api/store/:slug', storefrontRouter);
  app.use('/api/v1/store/:slug', storefrontRouter);

  const companyDirectoryRouter = createCompanyDirectoryRouter(storefrontService);
  app.use('/api/companies', companyDirectoryRouter);
  app.use('/api/v1/companies', companyDirectoryRouter);

  // Super Admin Subscription Management API
  const subscriptionService =
    options.subscriptionService ?? createSubscriptionService(pgPool);

  // Mounted first so that "reconciliations" is not read as a subscription ID.
  const reconciliationRouter = createReconciliationRouter(createReconciliationService(pgPool), tokenService);
  app.use('/api/admin/subscriptions/reconciliations', reconciliationRouter);
  app.use('/api/v1/admin/subscriptions/reconciliations', reconciliationRouter);

  const subscriptionRouter = createSubscriptionRouter(
    subscriptionService,
    tokenService,
  );

  app.use('/api/admin/subscriptions', subscriptionRouter);
  app.use('/api/v1/admin/subscriptions', subscriptionRouter);

  // Razorpay Checkout, Business -> Admin: a business pays for a BillSphere plan.
  const checkoutRepository = createCheckoutRepository(pgPool);
  const platformPlanChanges = createPlatformPlanChangeService(checkoutRepository, pgPool);
  const platformPlanChangeRouter = createPlatformPlanChangeRouter(platformPlanChanges, tokenService, db);
  app.use('/api/business/checkout/subscription/plan-change', platformPlanChangeRouter);
  app.use('/api/v1/business/checkout/subscription/plan-change', platformPlanChangeRouter);

  const subscriptionCheckout = createSubscriptionCheckoutService(
    checkoutRepository,
    subscriptionService,
    platformPlanChanges,
    pgPool,
  );
  const subscriptionCheckoutRouter = createSubscriptionCheckoutRouter(
    subscriptionCheckout,
    tokenService,
    db,
  );

  app.use('/api/business/checkout', subscriptionCheckoutRouter);
  app.use('/api/v1/business/checkout', subscriptionCheckoutRouter);

  // Razorpay Checkout, Customer -> Business, settled only through Route.
  const purchaseCheckout = createPurchaseCheckoutService(
    checkoutRepository,
    createStorefrontRepository(pgPool),
  );
  const customerPlanChanges = createCustomerPlanChangeService(checkoutRepository, pgPool, purchaseCheckout);
  purchaseCheckout.usePlanChanges(customerPlanChanges);
  const customerPlanChangeRouter = createCustomerPlanChangeRouter(customerPlanChanges, tokenService);
  app.use('/api/customer/subscriptions/:purchaseId/plan-change', customerPlanChangeRouter);
  app.use('/api/v1/customer/subscriptions/:purchaseId/plan-change', customerPlanChangeRouter);

  const customerPlanCatalogRouter = createCustomerPlanCatalogRouter(customerPlanChanges, tokenService);
  app.use('/api/customer/plans', customerPlanCatalogRouter);
  app.use('/api/v1/customer/plans', customerPlanCatalogRouter);

  const purchaseRouter = createPurchaseCheckoutRouter(purchaseCheckout, tokenService);
  app.use('/api/store/:slug/checkout', purchaseRouter);
  app.use('/api/v1/store/:slug/checkout', purchaseRouter);

  const businessCustomersRouter = createBusinessCustomersRouter(purchaseCheckout, tokenService, db);
  app.use('/api/business/customers', businessCustomersRouter);
  app.use('/api/v1/business/customers', businessCustomersRouter);

  const routeAccountRouter = createRouteAccountRouter(purchaseCheckout, tokenService);
  app.use('/api/admin/route-accounts', routeAccountRouter);
  app.use('/api/v1/admin/route-accounts', routeAccountRouter);

  const webhookRouter = createWebhookRouter(
    createWebhookService(checkoutRepository, subscriptionCheckout, purchaseCheckout),
  );
  app.use('/api/webhooks/razorpay', webhookRouter);
  app.use('/api/v1/webhooks/razorpay', webhookRouter);

  // Super Admin Platform Invoice & Credit Note Management API
  const invoiceService =
    options.invoiceService ?? createInvoiceService(pgPool);

  const invoiceRouter = createInvoiceRouter(invoiceService, tokenService);
  const creditNotesRouter = createCreditNotesRouter(invoiceService, tokenService);

  app.use('/api/admin/invoices', invoiceRouter);
  app.use('/api/v1/admin/invoices', invoiceRouter);
  app.use('/api/admin/credit-notes', creditNotesRouter);
  app.use('/api/v1/admin/credit-notes', creditNotesRouter);

  // Super Admin Reports & Analytics API
  const reportService =
    options.reportService ?? createReportService(createReportRepository(pgPool));

  const reportRouter = createReportRouter(reportService, tokenService);

  app.use('/api/admin/reports', reportRouter);
  app.use('/api/v1/admin/reports', reportRouter);

  // Super Admin Settings API
  const settingsService =
    options.settingsService ??
    createSettingsService(
      createSettingsRepository(pgPool),
      passwordService,
      tokenService,
    );

  const settingsRouter = createSettingsRouter(settingsService, tokenService);

  app.use('/api/admin/settings', settingsRouter);
  app.use('/api/v1/admin/settings', settingsRouter);

  // Super Admin Refund Management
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

  // Super Admin Notifications & Monitoring API
  const adminNotificationsService =
    options.adminNotificationsService ??
    createAdminNotificationsService(pgPool);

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
