import type { Request, Response } from 'express';
import { sendSuccess } from '../../../utils/api-response';
import { UnauthorizedError } from '../../../utils/app-error';
import { clearAuthCookies } from '../../auth/utils/cookie.utils';
import type { SettingsService } from '../services/settings.service';
import {
  changePasswordSchema,
  updateProfileSchema,
} from '../validators/settings.validator';

function parseBooleanFlag(value: unknown): boolean {
  return value === true || value === 'true' || value === '1';
}

export function createSettingsController(service: SettingsService) {
  return {
    getProfile: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const profile = await service.getProfile(req.auth.userId);
      sendSuccess(res, 200, 'Admin profile retrieved successfully.', { profile });
    },

    updateProfile: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const input = updateProfileSchema.parse(req.body);
      const removePhoto = parseBooleanFlag(req.body?.removePhoto);
      const profile = await service.updateProfile(
        req.auth.userId,
        input,
        req.file,
        removePhoto,
      );
      sendSuccess(res, 200, 'Admin profile updated successfully.', { profile });
    },

    changePassword: async (req: Request, res: Response): Promise<void> => {
      if (!req.auth) {
        throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
      }
      const input = changePasswordSchema.parse(req.body);
      await service.changePassword(req.auth.userId, input);
      clearAuthCookies(res);
      sendSuccess(res, 200, 'Password updated successfully.', null);
    },
  };
}
