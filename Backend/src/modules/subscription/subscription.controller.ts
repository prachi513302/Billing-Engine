import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { UnauthorizedError } from '../../utils/app-error';
import type { SubscriptionService } from './subscription.service';
import type { SubscriptionStatus } from './subscription.types';
import {
  cancelSubscriptionSchema,
  createSubscriptionSchema,
  listCancellationsQuerySchema,
  listChangesQuerySchema,
  listCustomerOptionsQuerySchema,
  listHistoryQuerySchema,
  listRenewalsQuerySchema,
  listSubscriptionsQuerySchema,
  planChangeSchema,
  subscriptionIdParamsSchema,
  updateAutoRenewSchema,
  updateSubscriptionSchema,
} from './subscription.validation';

function requireAuth(req: Request) {
  if (!req.auth) {
    throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
  }
  return req.auth;
}

export function createSubscriptionController(service: SubscriptionService) {
  const listByStatus = (status: SubscriptionStatus, label: string) =>
    async (req: Request, res: Response): Promise<void> => {
      const query = listSubscriptionsQuerySchema.parse(req.query);
      const data = await service.listSubscriptions(query, status);
      sendSuccess(res, 200, `${label} subscriptions retrieved successfully.`, data);
    };

  return {
    dashboardStats: async (_req: Request, res: Response): Promise<void> => {
      const stats = await service.getDashboardStats();
      sendSuccess(res, 200, 'Subscription dashboard statistics retrieved successfully.', stats);
    },

    list: async (req: Request, res: Response): Promise<void> => {
      const query = listSubscriptionsQuerySchema.parse(req.query);
      const data = await service.listSubscriptions(query);
      sendSuccess(res, 200, 'Subscriptions retrieved successfully.', data);
    },

    listActive: listByStatus('ACTIVE', 'Active'),
    listPending: listByStatus('PENDING', 'Pending'),
    listExpired: listByStatus('EXPIRED', 'Expired'),
    listCancelled: listByStatus('CANCELLED', 'Cancelled'),

    details: async (req: Request, res: Response): Promise<void> => {
      const { id } = subscriptionIdParamsSchema.parse(req.params);
      const data = await service.getSubscriptionDetails(id);
      sendSuccess(res, 200, 'Subscription details retrieved successfully.', data);
    },

    create: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const input = createSubscriptionSchema.parse(req.body);
      const subscription = await service.createSubscription(input, actor);
      sendSuccess(res, 201, 'Subscription created successfully.', { subscription });
    },

    update: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = subscriptionIdParamsSchema.parse(req.params);
      const input = updateSubscriptionSchema.parse(req.body);
      const subscription = await service.updateSubscription(id, input, actor);
      sendSuccess(res, 200, 'Subscription updated successfully.', { subscription });
    },

    renewals: async (req: Request, res: Response): Promise<void> => {
      const query = listRenewalsQuerySchema.parse(req.query);
      const data = await service.listRenewals(query);
      sendSuccess(res, 200, 'Upcoming renewals retrieved successfully.', data);
    },

    renewalHistory: async (req: Request, res: Response): Promise<void> => {
      const { id } = subscriptionIdParamsSchema.parse(req.params);
      const history = await service.getRenewalHistory(id);
      sendSuccess(res, 200, 'Renewal history retrieved successfully.', { history });
    },

    updateAutoRenew: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = subscriptionIdParamsSchema.parse(req.params);
      const input = updateAutoRenewSchema.parse(req.body);
      const subscription = await service.updateAutoRenew(id, input, actor);
      sendSuccess(
        res,
        200,
        `Auto-renewal turned ${input.autoRenew ? 'on' : 'off'} successfully.`,
        { subscription },
      );
    },

    history: async (req: Request, res: Response): Promise<void> => {
      const { id } = subscriptionIdParamsSchema.parse(req.params);
      const history = await service.getHistory(id);
      sendSuccess(res, 200, 'Subscription history retrieved successfully.', { history });
    },

    globalHistory: async (req: Request, res: Response): Promise<void> => {
      const query = listHistoryQuerySchema.parse(req.query);
      const data = await service.listGlobalHistory(query);
      sendSuccess(res, 200, 'Subscription activity history retrieved successfully.', data);
    },

    upgrade: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = subscriptionIdParamsSchema.parse(req.params);
      const input = planChangeSchema.parse(req.body);
      const result = await service.upgradeSubscription(id, input, actor);
      sendSuccess(
        res,
        200,
        input.effectiveMode === 'IMMEDIATE'
          ? 'Subscription upgraded immediately.'
          : 'Subscription upgrade scheduled for next billing cycle.',
        result,
      );
    },

    downgrade: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = subscriptionIdParamsSchema.parse(req.params);
      const input = planChangeSchema.parse(req.body);
      const result = await service.downgradeSubscription(id, input, actor);
      sendSuccess(
        res,
        200,
        input.effectiveMode === 'IMMEDIATE'
          ? 'Subscription downgraded immediately.'
          : 'Subscription downgrade scheduled for next billing cycle.',
        result,
      );
    },

    changes: async (req: Request, res: Response): Promise<void> => {
      const { id } = subscriptionIdParamsSchema.parse(req.params);
      const changes = await service.getChanges(id, false);
      sendSuccess(res, 200, 'Subscription changes retrieved successfully.', { changes });
    },

    pendingChanges: async (req: Request, res: Response): Promise<void> => {
      const { id } = subscriptionIdParamsSchema.parse(req.params);
      const changes = await service.getChanges(id, true);
      sendSuccess(res, 200, 'Pending subscription changes retrieved successfully.', { changes });
    },

    globalChanges: async (req: Request, res: Response): Promise<void> => {
      const query = listChangesQuerySchema.parse(req.query);
      const data = await service.listGlobalChanges(query);
      sendSuccess(res, 200, 'Subscription plan changes retrieved successfully.', data);
    },

    cancel: async (req: Request, res: Response): Promise<void> => {
      const actor = requireAuth(req);
      const { id } = subscriptionIdParamsSchema.parse(req.params);
      const input = cancelSubscriptionSchema.parse(req.body);
      const result = await service.cancelSubscription(id, input, actor);
      sendSuccess(
        res,
        200,
        input.cancellationType === 'IMMEDIATE'
          ? 'Subscription cancelled immediately.'
          : 'Subscription cancellation scheduled for end of billing period.',
        result,
      );
    },

    cancellations: async (req: Request, res: Response): Promise<void> => {
      const query = listCancellationsQuerySchema.parse(req.query);
      const data = await service.listGlobalCancellations(query);
      sendSuccess(res, 200, 'Subscription cancellations retrieved successfully.', data);
    },

    cancellationById: async (req: Request, res: Response): Promise<void> => {
      const { id } = subscriptionIdParamsSchema.parse(req.params);
      const cancellations = await service.getCancellationBySubscription(id);
      sendSuccess(res, 200, 'Subscription cancellation details retrieved successfully.', {
        cancellations,
        latest: cancellations[0] ?? null,
      });
    },

    customerOptions: async (req: Request, res: Response): Promise<void> => {
      const query = listCustomerOptionsQuerySchema.parse(req.query);
      const customers = await service.listCustomerOptions(query.businessId);
      sendSuccess(res, 200, 'Customer options retrieved successfully.', { customers });
    },
  };
}
