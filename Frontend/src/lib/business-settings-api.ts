import { apiRequest } from '@/lib/api-client';

export interface BusinessSettings {
  businessName: string;
  businessEmail: string;
  ownerName: string;
  canEdit: boolean;
}

export type UpdateBusinessSettingsPayload = Omit<BusinessSettings, 'canEdit'>;

export interface ChangeBusinessPasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export const businessSettingsApi = {
  async get(): Promise<BusinessSettings> {
    const res = await apiRequest<{ settings: BusinessSettings }>('/business/settings');
    return res.data.settings;
  },

  async update(payload: UpdateBusinessSettingsPayload): Promise<BusinessSettings> {
    const res = await apiRequest<{ settings: BusinessSettings }>('/business/settings', {
      method: 'PATCH',
      body: payload,
    });
    return res.data.settings;
  },

  async changePassword(payload: ChangeBusinessPasswordPayload): Promise<string> {
    const res = await apiRequest<null>('/business/settings/change-password', {
      method: 'PATCH',
      body: payload,
    });
    return res.message;
  },
};
