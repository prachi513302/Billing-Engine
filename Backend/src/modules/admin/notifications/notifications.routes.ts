import { Router } from 'express';
import { asyncHandler } from '../../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../../auth/middlewares/auth.middleware';
import type { TokenService } from '../../auth/services/token.service';
import { createAdminNotificationsController } from './notifications.controller';
import type { AdminNotificationsService } from './notifications.service';

export function createAdminNotificationsRouter(
  service: AdminNotificationsService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createAdminNotificationsController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  // Strictly SUPER_ADMIN only
  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  router.get('/inbox', asyncHandler(controller.inbox));
  router.get('/inbox/unread-count', asyncHandler(controller.unreadCount));
  router.post('/inbox/read-all', asyncHandler(controller.markAllRead));
  router.post('/inbox/:id/read', asyncHandler(controller.markRead));
  router.get('/status', asyncHandler(controller.status));
  router.post('/test-email', asyncHandler(controller.sendTestEmail));
  router.post('/check-expiries', asyncHandler(controller.checkExpiries));
  router.get('/', asyncHandler(controller.list));
  router.get('/:id', asyncHandler(controller.details));
  router.post('/:id/retry', asyncHandler(controller.retry));

  return router;
}
