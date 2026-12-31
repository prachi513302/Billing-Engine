import { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import type { AuthDatabase } from '../../config/database';
import { sendSuccess } from '../../utils/api-response';
import { asyncHandler } from '../../utils/async-handler';
import {
  authorizeAccountTypes,
  authorizeRoles,
  createAuthenticateMiddleware,
  createRequireActiveBusinessMiddleware,
} from '../auth/middlewares/auth.middleware';
import type { TokenService } from '../auth/services/token.service';
import { BILLING_CYCLE_VALUES } from '../subscription/subscription.validation';
import type { CustomerPlanChangeService } from './customer-plan-change.service';
import type { PlatformPlanChangeService } from './platform-plan-change.service';
import type { ReconciliationService } from './reconciliation.service';

const platformTarget = z.object({ planId: z.string().uuid(), billingCycle: z.enum(BILLING_CYCLE_VALUES) });
const customerTarget = z.object({ offeringId: z.string().uuid() });
const uuid = z.string().uuid();
const resolveSchema = z.object({
  type: z.enum(['BUSINESS', 'CUSTOMER']),
  note: z.string().trim().min(3, 'Write what was done.').max(500),
  refundReference: z.string().trim().max(120).optional(),
});

/** Mounted at /business/checkout/subscription/plan-change. Staff may only look. */
export function createPlatformPlanChangeRouter(
  service: PlatformPlanChangeService,
  tokenService: TokenService,
  db: AuthDatabase,
): Router {
  const router = Router();
  router.use(
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('BUSINESS'),
    authorizeRoles('BUSINESS_OWNER', 'BUSINESS_MEMBER'),
    createRequireActiveBusinessMiddleware(db),
  );
  const owner: RequestHandler = authorizeRoles('BUSINESS_OWNER');

  router.get(
    '/',
    asyncHandler(async (req, res) => sendSuccess(res, 200, 'Your plan.', await service.overview(req.auth!))),
  );
  router.post(
    '/quote',
    owner,
    asyncHandler(async (req, res) =>
      sendSuccess(res, 200, 'Quote.', await service.quote(req.auth!, platformTarget.parse(req.body))),
    ),
  );
  router.post(
    '/',
    owner,
    asyncHandler(async (req, res) =>
      sendSuccess(res, 201, 'Plan change started.', await service.start(req.auth!, platformTarget.parse(req.body))),
    ),
  );
  router.delete(
    '/',
    owner,
    asyncHandler(async (req, res) => {
      await service.cancel(req.auth!);
      return sendSuccess(res, 200, 'Pending change cancelled.', null);
    }),
  );
  return router;
}

/** Mounted at /customer/subscriptions/:purchaseId/plan-change. */
export function createCustomerPlanChangeRouter(
  service: CustomerPlanChangeService,
  tokenService: TokenService,
): Router {
  const router = Router({ mergeParams: true });
  router.use(
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('CUSTOMER'),
    authorizeRoles('CUSTOMER'),
  );
  const purchaseId = (req: Request) => uuid.parse((req.params as { purchaseId?: string }).purchaseId);

  router.get(
    '/',
    asyncHandler(async (req, res) =>
      sendSuccess(res, 200, 'Your plan.', await service.overview(req.auth!, purchaseId(req))),
    ),
  );
  router.post(
    '/quote',
    asyncHandler(async (req, res) => {
      const { offeringId } = customerTarget.parse(req.body);
      return sendSuccess(res, 200, 'Quote.', await service.quote(req.auth!, purchaseId(req), offeringId));
    }),
  );
  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const { offeringId } = customerTarget.parse(req.body);
      const data = await service.start(req.auth!, purchaseId(req), offeringId);
      return sendSuccess(res, 201, 'Plan change started.', data);
    }),
  );
  router.delete(
    '/',
    asyncHandler(async (req, res) => {
      await service.cancel(req.auth!, purchaseId(req));
      return sendSuccess(res, 200, 'Pending change cancelled.', null);
    }),
  );
  return router;
}

/** Mounted at /customer/plans. */
export function createCustomerPlanCatalogRouter(
  service: CustomerPlanChangeService,
  tokenService: TokenService,
): Router {
  const router = Router();
  router.use(
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('CUSTOMER'),
    authorizeRoles('CUSTOMER'),
  );
  router.get(
    '/',
    asyncHandler(async (req, res) => sendSuccess(res, 200, 'Your plans.', await service.catalog(req.auth!))),
  );
  return router;
}

/** Mounted at /admin/subscriptions/reconciliations, ahead of the /:id routes. */
export function createReconciliationRouter(
  service: ReconciliationService,
  tokenService: TokenService,
): Router {
  const router = Router();
  router.use(
    createAuthenticateMiddleware(tokenService),
    authorizeAccountTypes('SUPER_ADMIN'),
    authorizeRoles('SUPER_ADMIN'),
  );
  router.get(
    '/',
    asyncHandler(async (_req, res) => sendSuccess(res, 200, 'Payments to review.', await service.list())),
  );
  router.post(
    '/:id/resolve',
    asyncHandler(async (req, res) => {
      await service.resolve(req.auth!, uuid.parse(req.params.id), resolveSchema.parse(req.body));
      return sendSuccess(res, 200, 'Marked as resolved.', null);
    }),
  );
  return router;
}
