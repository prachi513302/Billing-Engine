import { Router } from 'express';
import { asyncHandler } from '../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
} from '../auth/middlewares/auth.middleware';
import type { TokenService } from '../auth/services/token.service';
import { createSubscriptionController } from './subscription.controller';
import type { SubscriptionService } from './subscription.service';

export function createSubscriptionRouter(
  service: SubscriptionService,
  tokenService: TokenService,
): Router {
  const router = Router();
  const controller = createSubscriptionController(service);
  const authenticate = createAuthenticateMiddleware(tokenService);

  // Strictly SUPER_ADMIN only — reusing existing authentication & authorization middleware
  router.use(authenticate, authorizeAccountTypes('SUPER_ADMIN'), authorizeRoles('SUPER_ADMIN'));

  // Dashboard & static routes MUST be registered before /:id
  router.get('/dashboard/stats', asyncHandler(controller.dashboardStats));

  // Status-filtered views
  router.get('/active', asyncHandler(controller.listActive));
  router.get('/pending', asyncHandler(controller.listPending));
  router.get('/expired', asyncHandler(controller.listExpired));
  router.get('/cancelled', asyncHandler(controller.listCancelled));

  // Cross-subscription modules
  router.get('/renewals', asyncHandler(controller.renewals));
  router.get('/history', asyncHandler(controller.globalHistory));
  router.get('/changes', asyncHandler(controller.globalChanges));
  router.get('/cancellations', asyncHandler(controller.cancellations));
  router.get('/options/customers', asyncHandler(controller.customerOptions));

  // Core CRUD
  router.get('/', asyncHandler(controller.list));
  router.post('/', asyncHandler(controller.create));
  router.get('/:id', asyncHandler(controller.details));
  router.patch('/:id', asyncHandler(controller.update));

  // Renewals & auto-renew
  router.get('/:id/renewal-history', asyncHandler(controller.renewalHistory));
  router.patch('/:id/auto-renew', asyncHandler(controller.updateAutoRenew));

  // History
  router.get('/:id/history', asyncHandler(controller.history));

  // Upgrade & downgrade management
  router.post('/:id/upgrade', asyncHandler(controller.upgrade));
  router.post('/:id/downgrade', asyncHandler(controller.downgrade));
  router.get('/:id/changes', asyncHandler(controller.changes));
  router.get('/:id/pending-changes', asyncHandler(controller.pendingChanges));

  // Cancellation management
  router.post('/:id/cancel', asyncHandler(controller.cancel));
  router.get('/:id/cancellation', asyncHandler(controller.cancellationById));

  return router;
}
