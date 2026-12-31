import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { UnauthorizedError } from '../../utils/app-error';
import type { CustomerPortalService } from './customer-portal.service';
import {
  changeCustomerPasswordSchema,
  customerInvoicesQuerySchema,
  customerPaymentsQuerySchema,
  updateCustomerProfileSchema,
} from './customer-portal.validator';

function getCustomerId(req: Request): string {
  const userId = req.auth?.userId;
  if (!userId) {
    throw new UnauthorizedError('Authentication is required.', 'UNAUTHORIZED');
  }
  return userId;
}

export function createCustomerPortalController(service: CustomerPortalService) {
  return {
    async getDashboard(req: Request, res: Response) {
      const data = await service.getDashboard(getCustomerId(req));
      sendSuccess(res, 200, 'Customer dashboard loaded successfully.', data);
    },

    async listPayments(req: Request, res: Response) {
      const query = customerPaymentsQuerySchema.parse(req.query);
      const data = await service.listPayments(getCustomerId(req), query);
      sendSuccess(res, 200, 'Payments loaded successfully.', data);
    },

    async listSubscriptions(req: Request, res: Response) {
      const items = await service.listSubscriptions(getCustomerId(req));
      sendSuccess(res, 200, 'Subscriptions loaded successfully.', { items });
    },

    async listInvoices(req: Request, res: Response) {
      const query = customerInvoicesQuerySchema.parse(req.query);
      const data = await service.listInvoices(getCustomerId(req), query);
      sendSuccess(res, 200, 'Invoices loaded successfully.', data);
    },

    async getSettings(req: Request, res: Response) {
      const profile = await service.getSettings(getCustomerId(req));
      sendSuccess(res, 200, 'Customer settings loaded successfully.', profile);
    },

    async updateSettings(req: Request, res: Response) {
      const input = updateCustomerProfileSchema.parse(req.body);
      const profile = await service.updateSettings(getCustomerId(req), input);
      sendSuccess(res, 200, 'Profile updated successfully.', profile);
    },

    async changePassword(req: Request, res: Response) {
      const input = changeCustomerPasswordSchema.parse(req.body);
      await service.changePassword(getCustomerId(req), input);
      sendSuccess(res, 200, 'Password changed successfully. Please sign in again.', {
        changed: true,
      });
    },
  };
}
