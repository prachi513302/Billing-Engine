import { Request, Response } from 'express';
import { sendSuccess } from '../../../utils/api-response';
import { UnauthorizedError } from '../../../utils/app-error';
import type { AdminBusinessesService } from './businesses.service';
import {
  businessIdParamsSchema,
  listBusinessesQuerySchema,
  updateBusinessStatusSchema,
} from './businesses.validation';

export function createAdminBusinessesController(service: AdminBusinessesService) {
  return {
    list: async (req: Request, res: Response): Promise<void> => {
      const query = listBusinessesQuerySchema.parse(req.query);
      const data = await service.listBusinesses(query);
      sendSuccess(res, 200, 'Businesses retrieved successfully.', data);
    },

    details: async (req: Request, res: Response): Promise<void> => {
      const { businessId } = businessIdParamsSchema.parse(req.params);
      const business = await service.getBusinessById(businessId);
      sendSuccess(res, 200, 'Business details retrieved successfully.', { business });
    },

    subscription: async (req: Request, res: Response): Promise<void> => {
      const { businessId } = businessIdParamsSchema.parse(req.params);
      const subscription = await service.getBusinessSubscription(businessId);
      sendSuccess(res, 200, 'Business subscription retrieved successfully.', { subscription });
    },

    activity: async (req: Request, res: Response): Promise<void> => {
      const { businessId } = businessIdParamsSchema.parse(req.params);
      const activities = await service.getBusinessActivity(businessId);
      sendSuccess(res, 200, 'Business activity retrieved successfully.', { activities });
    },

    history: async (req: Request, res: Response): Promise<void> => {
      const { businessId } = businessIdParamsSchema.parse(req.params);
      const history = await service.getRegistrationHistory(businessId);
      sendSuccess(res, 200, 'Registration history retrieved successfully.', { history });
    },

    updateStatus: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const { businessId } = businessIdParamsSchema.parse(req.params);
      const input = updateBusinessStatusSchema.parse(req.body);
      const business = await service.updateBusinessStatus(businessId, input, req.auth);

      const message =
        input.status === 'SUSPENDED'
          ? 'Business suspended successfully.'
          : input.status === 'ACTIVE'
            ? 'Business activated successfully.'
            : 'Business status updated successfully.';

      sendSuccess(res, 200, message, { business });
    },
  };
}
