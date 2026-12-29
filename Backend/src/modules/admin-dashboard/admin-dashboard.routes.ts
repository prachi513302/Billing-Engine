import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../auth/middlewares/auth.middleware';
import type { TokenService } from '../auth/services/token.service';
import { createAdminDashboardController } from './admin-dashboard.controller';
import type { AdminDashboardService } from './admin-dashboard.service';

export function createAdminDashboardRouter(
  service: AdminDashboardService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createAdminDashboardController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  // Strictly SUPER_ADMIN only
  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  router.get('/overview', asyncHandler(controller.overview));
  router.get('/revenue', asyncHandler(controller.revenue));
  router.get('/subscriptions', asyncHandler(controller.subscriptions));
  router.get('/recent-businesses', asyncHandler(controller.recentBusinesses));
  router.get('/recent-transactions', asyncHandler(controller.recentTransactions));

  return router;
}
