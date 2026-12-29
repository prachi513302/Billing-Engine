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
import { createBusinessDashboardController } from './dashboard.controller';
import type { BusinessDashboardService } from './dashboard.service';

export function createBusinessDashboardRouter(
  service: BusinessDashboardService,
  tokenService: TokenService,
  db: AuthDatabase,
): Router {
  const router = Router();
  const controller = createBusinessDashboardController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);
  const requireActiveBusiness = createRequireActiveBusinessMiddleware(db);

  // Strictly BUSINESS tenant users only (active business, never trusts frontend businessId)
  router.use(
    authenticate,
    authorizeAccountTypes('BUSINESS'),
    authorizeRoles('BUSINESS_OWNER', 'BUSINESS_MEMBER'),
    requireActiveBusiness,
  );

  router.get('/overview', asyncHandler(controller.overview));
  router.get('/analytics', asyncHandler(controller.analytics));
  router.get('/recent-activity', asyncHandler(controller.recentActivity));
  router.get('/subscription', asyncHandler(controller.subscription));

  router.get('/notifications', asyncHandler(controller.notifications));
  router.post('/notifications/read-all', asyncHandler(controller.markAllNotificationsRead));
  router.post('/notifications/:id/read', asyncHandler(controller.markNotificationRead));

  return router;
}
