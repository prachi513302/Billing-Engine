import { Router } from 'express';
import { asyncHandler } from '../../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../../auth/middlewares/auth.middleware';
import type { TokenService } from '../../auth/services/token.service';
import { createAdminPlansController } from './plans.controller';
import type { AdminPlansService } from './plans.service';

export function createAdminPlansRouter(
  service: AdminPlansService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createAdminPlansController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  // Strictly SUPER_ADMIN only
  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  // Register /stats before /:planId so "stats" is never parsed as a UUID
  router.get('/stats', asyncHandler(controller.stats));
  router.get('/', asyncHandler(controller.list));
  router.post('/', asyncHandler(controller.create));
  router.get('/:planId', asyncHandler(controller.details));
  router.patch('/:planId', asyncHandler(controller.update));
  router.patch('/:planId/status', asyncHandler(controller.updateStatus));
  router.get('/:planId/businesses', asyncHandler(controller.businesses));

  return router;
}

export function createPublicPlansRouter(service: AdminPlansService): Router {
  const router = Router();
  const controller = createAdminPlansController(service);

  router.get('/', asyncHandler(controller.listPublic));

  return router;
}
