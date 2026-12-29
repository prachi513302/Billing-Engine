'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminNotificationApi } from '@/lib/admin/admin-notification-api';
import type {
  NotificationListQueryParams,
} from '@/types/admin/admin-notification.types';

export const ADMIN_NOTIFICATION_QUERY_KEYS = {
  all: ['admin', 'notifications'] as const,
  list: (params: NotificationListQueryParams) =>
    ['admin', 'notifications', 'list', params] as const,
  status: ['admin', 'notifications', 'status'] as const,
  detail: (id: string) => ['admin', 'notifications', 'detail', id] as const,
};

export function useAdminInbox(page: number, enabled = true) {
  return useQuery({
    queryKey: [...ADMIN_NOTIFICATION_QUERY_KEYS.all, 'inbox', page] as const,
    queryFn: () => adminNotificationApi.listInbox(page),
    enabled,
    refetchInterval: 30 * 1000,
    placeholderData: (prev) => prev,
  });
}

/** Drives the header bell badge. */
export function useAdminUnreadCount() {
  return useQuery({
    queryKey: [...ADMIN_NOTIFICATION_QUERY_KEYS.all, 'unread-count'] as const,
    queryFn: () => adminNotificationApi.getUnreadCount(),
    refetchInterval: 30 * 1000,
  });
}

export function useMarkInboxRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => adminNotificationApi.markInboxRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_NOTIFICATION_QUERY_KEYS.all });
    },
  });
}

export function useMarkAllInboxRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => adminNotificationApi.markAllInboxRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_NOTIFICATION_QUERY_KEYS.all });
    },
  });
}

export function useAdminNotifications(
  params: NotificationListQueryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: ADMIN_NOTIFICATION_QUERY_KEYS.list(params),
    queryFn: () => adminNotificationApi.listNotifications(params),
    enabled,
    staleTime: 10 * 1000,
    placeholderData: (prev) => prev,
    refetchOnWindowFocus: false,
  });
}

export function useAdminNotificationStatus(enabled = true) {
  return useQuery({
    queryKey: ADMIN_NOTIFICATION_QUERY_KEYS.status,
    queryFn: () => adminNotificationApi.getInfraStatus(),
    enabled,
    staleTime: 10 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useRetryAdminNotification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => adminNotificationApi.retryNotification(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_NOTIFICATION_QUERY_KEYS.all });
    },
  });
}

export function useCheckExpiries() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => adminNotificationApi.checkExpiries(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ADMIN_NOTIFICATION_QUERY_KEYS.all });
    },
  });
}
