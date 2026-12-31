import { Router } from 'express';
import type { AuthDatabase } from '../../config/database';
import { asyncHandler } from '../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
  createRequireActiveBusinessMiddleware,
} from '../auth/middlewares/auth.middleware';
import type { TokenService } from '../auth/services/token.service';
import {
  createBusinessCustomersController,
  createPurchaseCheckoutController,
  createRouteAccountController,
  createSubscriptionCheckoutController,
  createWebhookController,
} from './checkout.controller';
import type { WebhookService } from './checkout.service';
import type { PurchaseCheckoutService } from './purchase-checkout.service';
import type { SubscriptionCheckoutService } from './subscription-checkout.service';

export function createSubscriptionCheckoutRouter(
  service: SubscriptionCheckoutService,
  tokenService: TokenService,
  db: AuthDatabase,
): Router {
  const router = Router();
  const controller = createSubscriptionCheckoutController(service);

  router.use(
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('BUSINESS'),
    authorizeRoles('BUSINESS_OWNER'),
    createRequireActiveBusinessMiddleware(db),
  );

  router.post('/orders', asyncHandler(controller.createOrder));
  router.post('/verify', asyncHandler(controller.verify));
  router.get('/orders/:orderId', asyncHandler(controller.status));

  return router;
}

/** Mounted under a storefront: /store/:slug/checkout. */
export function createPurchaseCheckoutRouter(
  service: PurchaseCheckoutService,
  tokenService: TokenService,
): Router {
  const router = Router({ mergeParams: true });
  const controller = createPurchaseCheckoutController(service);
  const customer = [
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('CUSTOMER'),
    authorizeRoles('CUSTOMER'),
  ];

  router.get('/availability', asyncHandler(controller.availability));
  router.post('/orders', customer, asyncHandler(controller.createOrder));
  router.post('/verify', customer, asyncHandler(controller.verify));
  router.get('/orders/:orderId', customer, asyncHandler(controller.status));
  router.get('/purchases', customer, asyncHandler(controller.history));

  return router;
}

export function createBusinessCustomersRouter(
  service: PurchaseCheckoutService,
  tokenService: TokenService,
  db: AuthDatabase,
): Router {
  const router = Router();
  const controller = createBusinessCustomersController(service);

  router.use(
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('BUSINESS'),
    authorizeRoles('BUSINESS_OWNER', 'BUSINESS_MEMBER'),
    createRequireActiveBusinessMiddleware(db),
  );
  router.get('/', asyncHandler(controller.list));

  return router;
}

export function createRouteAccountRouter(
  service: PurchaseCheckoutService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createRouteAccountController(service);

  router.use(
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('SUPER_ADMIN'),
    authorizeRoles('SUPER_ADMIN'),
  );
  router.get('/:businessId', asyncHandler(controller.get));
  router.put('/:businessId/linked-account', asyncHandler(controller.setLinkedAccount));
  router.patch('/:businessId/enabled', asyncHandler(controller.setEnabled));

  return router;
}

export function createWebhookRouter(service: WebhookService): Router {
  const router = Router();
  router.post('/', asyncHandler(createWebhookController(service).receive));
  return router;
}
