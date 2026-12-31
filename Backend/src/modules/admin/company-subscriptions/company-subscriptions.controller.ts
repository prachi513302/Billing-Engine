import { Request, Response } from 'express';
import { sendSuccess } from '../../../utils/api-response';
import { businessIdParamsSchema } from '../businesses/businesses.validation';
import type { AdminCompanySubscriptionsService } from './company-subscriptions.service';
import { listCompanySubscriptionsQuerySchema } from './company-subscriptions.validation';

export function createAdminCompanySubscriptionsController(
  service: AdminCompanySubscriptionsService,
) {
  return {
    list: async (req: Request, res: Response): Promise<void> => {
      const query = listCompanySubscriptionsQuerySchema.parse(req.query);
      const data = await service.list(query);
      sendSuccess(res, 200, 'Company subscription overview retrieved successfully.', data);
    },

    details: async (req: Request, res: Response): Promise<void> => {
      const { businessId } = businessIdParamsSchema.parse(req.params);
      const data = await service.details(businessId);
      sendSuccess(res, 200, 'Company subscription details retrieved successfully.', data);
    },
  };
}
