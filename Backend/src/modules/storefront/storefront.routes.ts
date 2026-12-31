import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { isTest } from '../../config/env';
import { asyncHandler } from '../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../auth/middlewares/auth.middleware';
import { authRateLimiter } from '../auth/middlewares/rate-limit.middleware';
import type { TokenService } from '../auth/services/token.service';
import { createStorefrontController } from './storefront.controller';
import type { StorefrontService } from './storefront.service';

const noopLimiter = (_req: unknown, _res: unknown, next: () => void) => next();

const storefrontContactRateLimiter = isTest
  ? noopLimiter
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 10,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        success: false,
        message: 'Too many inquiries submitted. Please wait a few minutes and try again.',
        code: 'RATE_LIMIT_EXCEEDED',
      },
    });

/** Public list of companies for the main website. */
export function createCompanyDirectoryRouter(service: StorefrontService): Router {
  const router = Router();
  router.get('/', asyncHandler(createStorefrontController(service).listCompanies));
  return router;
}

export function createStorefrontRouter(
  service: StorefrontService,
  tokenService: TokenService,
): Router {
  const router = Router({ mergeParams: true });
  const controller = createStorefrontController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  // Public business discovery & catalog endpoints
  router.get('/', asyncHandler(controller.getHome));
  router.get('/services', asyncHandler(controller.listServices));
  router.get('/services/:offeringId', asyncHandler(controller.getOfferingDetail));
  router.get('/pricing', asyncHandler(controller.getPricing));

  // Public contact form (rate-limited + honeypot protected)
  router.post('/contact', storefrontContactRateLimiter, asyncHandler(controller.submitContact));

  // Customer registration scoped to business storefront
  router.post('/auth/register', authRateLimiter, asyncHandler(controller.registerCustomer));

  // Customer-only actions (strictly separated from SUPER_ADMIN and BUSINESS roles)
  router.get(
    '/my-trials',
    authenticate,
    authorizeAccountTypes('CUSTOMER'),
    authorizeRoles('CUSTOMER'),
    asyncHandler(controller.listMyTrials),
  );
  router.post(
    '/offerings/:offeringId/start-trial',
    authenticate,
    authorizeAccountTypes('CUSTOMER'),
    authorizeRoles('CUSTOMER'),
    asyncHandler(controller.startFreeTrial),
  );

  return router;
}
