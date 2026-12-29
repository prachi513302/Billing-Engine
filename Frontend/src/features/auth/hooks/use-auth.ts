'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authService } from '../services/auth.service';
import { useAuthStore } from '../store/auth.store';
import type {
  BusinessRegisterPayload,
  ForgotPasswordPayload,
  LoginPayload,
  ResetPasswordPayload,
  VerifyResetOtpPayload,
} from '../types/auth.types';

export const AUTH_QUERY_KEYS = {
  currentUser: ['auth', 'me'] as const,
  invitation: (token: string) => ['auth', 'invitation', token] as const,
};

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: LoginPayload) => authService.login(payload),
    onSuccess: (data) => {
      setSession(data.user, data.accessToken);
      queryClient.setQueryData(AUTH_QUERY_KEYS.currentUser, { user: data.user });
    },
  });
}

export function useRegisterBusiness() {
  return useMutation({
    mutationFn: (payload: BusinessRegisterPayload) => authService.registerBusiness(payload),
  });
}

export function useLogout() {
  const clearSession = useAuthStore((s) => s.clearSession);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => authService.logout(),
    onSettled: () => {
      clearSession();
      queryClient.clear();
    },
  });
}

export function useCurrentUser(enabled = true) {
  const accessToken = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: AUTH_QUERY_KEYS.currentUser,
    queryFn: () => authService.getCurrentUser(),
    enabled: enabled && Boolean(accessToken),
  });
}

export function useValidateInvitation(token: string) {
  const trimmed = token.trim();
  return useQuery({
    queryKey: AUTH_QUERY_KEYS.invitation(trimmed),
    queryFn: () => authService.validateInvitation(trimmed),
    enabled: trimmed.length >= 16,
    retry: false,
    staleTime: 30 * 1000,
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (payload: ForgotPasswordPayload) => authService.forgotPassword(payload),
  });
}

export function useVerifyResetOtp() {
  return useMutation({
    mutationFn: (payload: VerifyResetOtpPayload) => authService.verifyResetOtp(payload),
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (payload: ResetPasswordPayload) => authService.resetPassword(payload),
  });
}
