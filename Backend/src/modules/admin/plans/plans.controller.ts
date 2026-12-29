import { Request, Response } from 'express';
import { sendSuccess } from '../../../utils/api-response';
import { UnauthorizedError } from '../../../utils/app-error';
import type { AdminPlansService } from './plans.service';
import {
  createPlanSchema,
  listPlansQuerySchema,
  planIdParamsSchema,
  updatePlanSchema,
  updatePlanStatusSchema,
} from './plans.validation';

export function createAdminPlansController(service: AdminPlansService) {
  return {
    stats: async (_req: Request, res: Response): Promise<void> => {
      const stats = await service.getStats();
      sendSuccess(res, 200, 'Plan statistics retrieved successfully.', stats);
    },

    list: async (req: Request, res: Response): Promise<void> => {
      const query = listPlansQuerySchema.parse(req.query);
      const data = await service.listPlans(query);
      sendSuccess(res, 200, 'Plans retrieved successfully.', data);
    },

    details: async (req: Request, res: Response): Promise<void> => {
      const { planId } = planIdParamsSchema.parse(req.params);
      const plan = await service.getPlanById(planId);
      sendSuccess(res, 200, 'Plan details retrieved successfully.', { plan });
    },

    create: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const input = createPlanSchema.parse(req.body);
      const plan = await service.createPlan(input, req.auth);
      sendSuccess(res, 201, 'Plan created successfully.', { plan });
    },

    update: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const { planId } = planIdParamsSchema.parse(req.params);
      const input = updatePlanSchema.parse(req.body);
      const plan = await service.updatePlan(planId, input, req.auth);
      sendSuccess(res, 200, 'Plan updated successfully.', { plan });
    },

    updateStatus: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const { planId } = planIdParamsSchema.parse(req.params);
      const input = updatePlanStatusSchema.parse(req.body);
      const plan = await service.updatePlanStatus(planId, input, req.auth);
      const message =
        input.status === 'ACTIVE'
          ? 'Plan activated successfully.'
          : 'Plan deactivated successfully.';
      sendSuccess(res, 200, message, { plan });
    },

    businesses: async (req: Request, res: Response): Promise<void> => {
      const { planId } = planIdParamsSchema.parse(req.params);
      const businesses = await service.listPlanBusinesses(planId);
      sendSuccess(res, 200, 'Plan subscribers retrieved successfully.', { businesses });
    },

    listPublic: async (_req: Request, res: Response): Promise<void> => {
      res.setHeader('Cache-Control', 'no-store');
      const plans = await service.listPublicPlans();
      sendSuccess(res, 200, 'Public plans retrieved successfully.', { plans });
    },
  };
}
