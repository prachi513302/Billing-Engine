import { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { ForbiddenError, UnauthorizedError } from '../../utils/app-error';
import type { BusinessDashboardService } from './dashboard.service';
import {
  analyticsQuerySchema,
  limitQuerySchema,
  notificationIdParamSchema,
} from './dashboard.validator';

function getAuthenticatedBusinessContext(req: Request): { businessId: string; email: string } {
  if (!req.auth) {
    throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
  }
  if (!req.auth.businessId) {
    throw new ForbiddenError(
      'No business workspace is associated with your account.',
      'BUSINESS_CONTEXT_MISSING',
    );
  }
  return {
    businessId: req.auth.businessId,
    email: req.auth.email,
  };
}

export function createBusinessDashboardController(service: BusinessDashboardService) {
  return {
    overview: async (req: Request, res: Response): Promise<void> => {
      const { businessId } = getAuthenticatedBusinessContext(req);
      const overview = await service.getOverview(businessId);
      sendSuccess(res, 200, 'Business dashboard overview retrieved successfully.', overview);
    },

    analytics: async (req: Request, res: Response): Promise<void> => {
      const { businessId } = getAuthenticatedBusinessContext(req);
      const query = analyticsQuerySchema.parse(req.query);
      const analytics = await service.getAnalytics(businessId, query);
      sendSuccess(res, 200, 'Business dashboard analytics retrieved successfully.', analytics);
    },

    recentActivity: async (req: Request, res: Response): Promise<void> => {
      const { businessId } = getAuthenticatedBusinessContext(req);
      const query = limitQuerySchema.parse(req.query);
      const activity = await service.getRecentActivity(businessId, query.limit);
      sendSuccess(res, 200, 'Recent business activity retrieved successfully.', activity);
    },

    subscription: async (req: Request, res: Response): Promise<void> => {
      const { businessId } = getAuthenticatedBusinessContext(req);
      const subscription = await service.getSubscription(businessId);
      sendSuccess(res, 200, 'Business subscription retrieved successfully.', { subscription });
    },

    notifications: async (req: Request, res: Response): Promise<void> => {
      const { businessId, email } = getAuthenticatedBusinessContext(req);
      const query = limitQuerySchema.parse(req.query);
      const data = await service.getNotifications(businessId, email, query.limit);
      sendSuccess(res, 200, 'Business notifications retrieved successfully.', data);
    },

    markNotificationRead: async (req: Request, res: Response): Promise<void> => {
      const { businessId, email } = getAuthenticatedBusinessContext(req);
      const { id } = notificationIdParamSchema.parse(req.params);
      await service.markNotificationRead(businessId, email, id);
      sendSuccess(res, 200, 'Notification marked as read.', { id, isRead: true });
    },

    markAllNotificationsRead: async (req: Request, res: Response): Promise<void> => {
      const { businessId, email } = getAuthenticatedBusinessContext(req);
      const result = await service.markAllNotificationsRead(businessId, email);
      sendSuccess(res, 200, 'All notifications marked as read.', result);
    },
  };
}
