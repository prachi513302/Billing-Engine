import { apiRequest, refreshSessionRequest } from '@/lib/api-client';
import type {
  AuthSessionResponse,
  BusinessRegisterPayload,
  CurrentUserResponse,
  ForgotPasswordPayload,
  ForgotPasswordResponse,
  InvitationValidationResult,
  LoginPayload,
  ResetPasswordPayload,
  ResetPasswordResponse,
  VerifyResetOtpPayload,
  VerifyResetOtpResponse,
} from '../types/auth.types';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000/api/v1'
).replace(/\/$/, '');

export const authService = {
  getGoogleAuthUrl(): string {
    return `${API_BASE_URL}/auth/google`;
  },

  async login(payload: LoginPayload): Promise<AuthSessionResponse> {
    const res = await apiRequest<AuthSessionResponse>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
    return res.data;
  },

  async registerBusiness(payload: BusinessRegisterPayload): Promise<CurrentUserResponse> {
    const res = await apiRequest<CurrentUserResponse>('/auth/register/business', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
    return res.data;
  },

  async refresh(): Promise<AuthSessionResponse> {
    const res = await refreshSessionRequest<AuthSessionResponse>();
    return res.data;
  },

  async logout(): Promise<void> {
    await apiRequest<null>('/auth/logout', {
      method: 'POST',
      skipRefreshOn401: true,
    });
  },

  async getCurrentUser(): Promise<CurrentUserResponse> {
    const res = await apiRequest<CurrentUserResponse>('/auth/me', {
      method: 'GET',
    });
    return res.data;
  },

  async validateInvitation(token: string): Promise<InvitationValidationResult> {
    const res = await apiRequest<{ invitation: InvitationValidationResult }>(
      `/auth/invitations/validate?token=${encodeURIComponent(token)}`,
      {
        method: 'GET',
        skipAuth: true,
      },
    );
    return res.data.invitation;
  },

  async forgotPassword(payload: ForgotPasswordPayload): Promise<{
    message: string;
    data: ForgotPasswordResponse;
  }> {
    const res = await apiRequest<ForgotPasswordResponse>('/auth/forgot-password', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
    return { message: res.message, data: res.data };
  },

  async verifyResetOtp(payload: VerifyResetOtpPayload): Promise<{
    message: string;
    data: VerifyResetOtpResponse;
  }> {
    const res = await apiRequest<VerifyResetOtpResponse>('/auth/forgot-password/verify-otp', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
    return { message: res.message, data: res.data };
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<{
    message: string;
    data: ResetPasswordResponse;
  }> {
    const res = await apiRequest<ResetPasswordResponse>('/auth/reset-password', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
    return { message: res.message, data: res.data };
  },
};
