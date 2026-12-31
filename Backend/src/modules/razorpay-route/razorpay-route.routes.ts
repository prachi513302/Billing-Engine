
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
import { createRazorpayRouteController } from './razorpay-route.controller';

export function createRazorpayRouteRouter(
  tokenService: TokenService,
  db: AuthDatabase,
  options: { allowOwnerCreate?: boolean } = {},
): Router {
  const router = Router();

  const controller = createRazorpayRouteController(db);

  // Authenticate and authorize business owners.
  router.use(
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('BUSINESS'),
    authorizeRoles('BUSINESS_OWNER'),
    createRequireActiveBusinessMiddleware(db),
  );

  
  // Create Razorpay Route linked account.
  if (options.allowOwnerCreate) {
    router.post('/linked-account', asyncHandler(controller.createLinkedAccount));
  }

  router.get(
  '/linked-account/status',
  asyncHandler(controller.getLinkedAccountStatus),
);
  return router;
}
