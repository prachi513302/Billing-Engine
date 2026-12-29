import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/api-response';
import { ForbiddenError, UnauthorizedError } from '../../utils/app-error';
import { clearAuthCookies } from '../auth/utils/cookie.utils';
import type { BusinessRequester, BusinessSettingsService } from './business-settings.service';
import {
  changeBusinessPasswordSchema,
  updateBusinessSettingsSchema,
} from './business-settings.validator';

/** Identity comes only from the verified token; client-supplied ids are never read. */
function requester(req: Request): BusinessRequester {
  if (!req.auth) {
    throw new UnauthorizedError('Authentication required.', 'UNAUTHORIZED');
  }
  if (!req.auth.businessId) {
    throw new ForbiddenError('No business is linked to this account.', 'BUSINESS_NOT_FOUND');
  }
  return { userId: req.auth.userId, businessId: req.auth.businessId };
}

export function createBusinessSettingsController(service: BusinessSettingsService) {
  return {
    get: async (req: Request, res: Response): Promise<void> => {
      const settings = await service.getSettings(requester(req));
      sendSuccess(res, 200, 'Business settings retrieved successfully.', { settings });
    },

    update: async (req: Request, res: Response): Promise<void> => {
      const who = requester(req);
      const input = updateBusinessSettingsSchema.parse(req.body);
      const settings = await service.updateSettings(who, input);
      sendSuccess(res, 200, 'Business settings updated successfully.', { settings });
    },

    changePassword: async (req: Request, res: Response): Promise<void> => {
      const { userId } = requester(req);
      const input = changeBusinessPasswordSchema.parse(req.body);
      await service.changePassword(userId, input);
      clearAuthCookies(res);
      sendSuccess(res, 200, 'Password changed. Please sign in again with your new password.', null);
    },
  };
}
