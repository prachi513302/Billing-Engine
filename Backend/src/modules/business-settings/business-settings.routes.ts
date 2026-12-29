import { Router } from 'express';
import type { AuthDatabase } from '../../config/database';
import { asyncHandler } from '../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
  createRequireActiveBusinessMiddleware,
} from '../auth/middlewares/auth.middleware';
import { loginRateLimiter } from '../auth/middlewares/rate-limit.middleware';
import type { TokenService } from '../auth/services/token.service';
import { createBusinessSettingsController } from './business-settings.controller';
import type { BusinessSettingsService } from './business-settings.service';

export function createBusinessSettingsRouter(
  service: BusinessSettingsService,
  tokenService: TokenService,
  db: AuthDatabase,
): Router {
  const router = Router();
  const controller = createBusinessSettingsController(service);

  router.use(
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('BUSINESS'),
    authorizeRoles('BUSINESS_OWNER', 'BUSINESS_MEMBER'),
    createRequireActiveBusinessMiddleware(db),
  );

  router.get('/', asyncHandler(controller.get));
  router.patch('/', asyncHandler(controller.update));
  // Failed attempts are rate limited to stop current-password guessing.
  router.patch('/change-password', loginRateLimiter, asyncHandler(controller.changePassword));

  return router;
}
