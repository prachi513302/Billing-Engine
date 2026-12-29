import { Request, Response } from 'express';
import { sendSuccess } from '../../../utils/api-response';
import { UnauthorizedError } from '../../../utils/app-error';
import type { AdminNotificationsService } from './notifications.service';
import {
  listAdminNotificationsQuerySchema,
  listInboxQuerySchema,
  notificationIdParamsSchema,
  sendAdminTestEmailSchema,
} from './notifications.validation';

function requireAdminEmail(req: Request): string {
  if (!req.auth) {
    throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
  }
  return req.auth.email;
}

export function createAdminNotificationsController(service: AdminNotificationsService) {
  return {
    inbox: async (req: Request, res: Response): Promise<void> => {
      const query = listInboxQuerySchema.parse(req.query);
      const data = await service.listInbox(requireAdminEmail(req), query);
      sendSuccess(res, 200, 'Inbox retrieved successfully.', data);
    },

    unreadCount: async (req: Request, res: Response): Promise<void> => {
      const unreadCount = await service.getUnreadCount(requireAdminEmail(req));
      sendSuccess(res, 200, 'Unread count retrieved successfully.', { unreadCount });
    },

    markRead: async (req: Request, res: Response): Promise<void> => {
      const { id } = notificationIdParamsSchema.parse(req.params);
      const notification = await service.markInboxRead(requireAdminEmail(req), id);
      sendSuccess(res, 200, 'Notification marked as read.', { notification });
    },

    markAllRead: async (req: Request, res: Response): Promise<void> => {
      const result = await service.markAllInboxRead(requireAdminEmail(req));
      sendSuccess(res, 200, 'All notifications marked as read.', result);
    },

    list: async (req: Request, res: Response): Promise<void> => {
      const query = listAdminNotificationsQuerySchema.parse(req.query);
      const data = await service.listNotifications(query);
      sendSuccess(res, 200, 'Notifications retrieved successfully.', data);
    },

    status: async (_req: Request, res: Response): Promise<void> => {
      const status = await service.getInfraStatus();
      sendSuccess(res, 200, 'Notification infrastructure status retrieved successfully.', {
        status,
      });
    },

    details: async (req: Request, res: Response): Promise<void> => {
      const { id } = notificationIdParamsSchema.parse(req.params);
      const notification = await service.getNotificationById(id);
      sendSuccess(res, 200, 'Notification details retrieved successfully.', { notification });
    },

    retry: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const { id } = notificationIdParamsSchema.parse(req.params);
      const result = await service.retryNotification(id, req.auth.email);
      sendSuccess(
        res,
        200,
        result.status === 'PENDING'
          ? 'Notification retry queued via BullMQ.'
          : result.status === 'SENT'
            ? 'Notification retry delivered successfully.'
            : 'Notification retry failed.',
        result,
      );
    },

    sendTestEmail: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const input = sendAdminTestEmailSchema.parse(req.body);
      const result = await service.sendTestEmail(input, req.auth.email);
      sendSuccess(
        res,
        200,
        result.status === 'PENDING'
          ? `Test email queued for ${input.toEmail} via BullMQ.`
          : result.status === 'SENT'
            ? `Test email sent to ${input.toEmail}.`
            : `Test email delivery to ${input.toEmail} failed.`,
        result,
      );
    },

    checkExpiries: async (_req: Request, res: Response): Promise<void> => {
      const scan = await service.checkExpiries();
      const totalQueued =
        scan.subscriptionsQueued +
        scan.subscriptionsExpiredNotified +
        scan.invoicesQueued +
        scan.pendingPaymentsQueued;
      sendSuccess(
        res,
        200,
        totalQueued > 0
          ? `Scheduled check complete: queued ${totalQueued} notification email(s).`
          : 'Scheduled check complete: no new reminders or alerts to send.',
        { scan },
      );
    },
  };
}
