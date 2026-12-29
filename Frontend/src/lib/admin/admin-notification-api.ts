import { apiRequest } from '@/lib/api-client';
import type {
  AdminNotification,
  ExpiryScanResult,
  InboxResponse,
  NotificationDispatchResponse,
  NotificationInfraStatus,
  NotificationListQueryParams,
  NotificationListResponse,
} from '@/types/admin/admin-notification.types';

export const adminNotificationApi = {
  async listInbox(page: number): Promise<InboxResponse> {
    const res = await apiRequest<InboxResponse>(`/admin/notifications/inbox?page=${page}`, {
      method: 'GET',
    });
    return res.data;
  },

  async getUnreadCount(): Promise<number> {
    const res = await apiRequest<{ unreadCount: number }>(
      '/admin/notifications/inbox/unread-count',
      { method: 'GET' },
    );
    return res.data.unreadCount;
  },

  async markInboxRead(id: string): Promise<void> {
    await apiRequest(`/admin/notifications/inbox/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    });
  },

  async markAllInboxRead(): Promise<void> {
    await apiRequest('/admin/notifications/inbox/read-all', { method: 'POST' });
  },

  async listNotifications(
    params: NotificationListQueryParams = {},
  ): Promise<NotificationListResponse> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.status && params.status !== 'ALL') query.set('status', params.status);
    if (params.type && params.type !== 'ALL') query.set('type', params.type);
    if (params.search?.trim()) query.set('search', params.search.trim());

    const qs = query.toString();
    const res = await apiRequest<NotificationListResponse>(
      `/admin/notifications${qs ? `?${qs}` : ''}`,
      { method: 'GET' },
    );
    return res.data;
  },

  async getInfraStatus(): Promise<NotificationInfraStatus> {
    const res = await apiRequest<{ status: NotificationInfraStatus }>(
      '/admin/notifications/status',
      { method: 'GET' },
    );
    return res.data.status;
  },

  async getNotificationById(id: string): Promise<AdminNotification> {
    const res = await apiRequest<{ notification: AdminNotification }>(
      `/admin/notifications/${encodeURIComponent(id)}`,
      { method: 'GET' },
    );
    return res.data.notification;
  },

  async retryNotification(id: string): Promise<{
    message: string;
    data: NotificationDispatchResponse;
  }> {
    const res = await apiRequest<NotificationDispatchResponse>(
      `/admin/notifications/${encodeURIComponent(id)}/retry`,
      { method: 'POST' },
    );
    return { message: res.message, data: res.data };
  },

  async checkExpiries(): Promise<{
    message: string;
    data: { scan: ExpiryScanResult };
  }> {
    const res = await apiRequest<{ scan: ExpiryScanResult }>(
      '/admin/notifications/check-expiries',
      { method: 'POST' },
    );
    return { message: res.message, data: res.data };
  },
};
