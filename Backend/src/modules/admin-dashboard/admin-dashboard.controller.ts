import { Request, Response } from 'express';
import { z } from 'zod';
import { sendSuccess } from '../../utils/api-response';
import type { AdminDashboardService } from './admin-dashboard.service';
import type { RevenuePeriod } from './admin-dashboard.types';

const revenueQuerySchema = z.object({
  period: z.enum(['7days', '30days', '6months', '1year']).default('6months'),
});

const limitQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export function createAdminDashboardController(service: AdminDashboardService) {
  return {
    overview: async (_req: Request, res: Response): Promise<void> => {
      const overview = await service.getOverview();
      sendSuccess(res, 200, 'Dashboard overview retrieved successfully.', overview);
    },

    revenue: async (req: Request, res: Response): Promise<void> => {
      const query = revenueQuerySchema.parse(req.query);
      const revenue = await service.getRevenue(query.period as RevenuePeriod);
      sendSuccess(res, 200, 'Revenue overview retrieved successfully.', revenue);
    },

    subscriptions: async (_req: Request, res: Response): Promise<void> => {
      const distribution = await service.getSubscriptionDistribution();
      sendSuccess(res, 200, 'Subscription distribution retrieved successfully.', distribution);
    },

    recentBusinesses: async (req: Request, res: Response): Promise<void> => {
      const query = limitQuerySchema.parse(req.query);
      const businesses = await service.getRecentBusinesses(query.limit);
      sendSuccess(res, 200, 'Recent businesses retrieved successfully.', { businesses });
    },

    recentTransactions: async (req: Request, res: Response): Promise<void> => {
      const query = limitQuerySchema.parse(req.query);
      const transactions = await service.getRecentTransactions(query.limit);
      sendSuccess(res, 200, 'Recent transactions retrieved successfully.', { transactions });
    },
  };
}
