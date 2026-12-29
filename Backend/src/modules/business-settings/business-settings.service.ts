import type { AuthDatabase } from '../../config/database';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/app-error';
import { invalidateBusinessDashboardCache } from '../admin-dashboard/admin-dashboard.cache';
import { PasswordService, defaultPasswordService } from '../auth/services/password.service';
import type { TokenService } from '../auth/services/token.service';
import type { BusinessSettingsRepository } from './business-settings.repository';
import type {
  ChangeBusinessPasswordInput,
  UpdateBusinessSettingsInput,
} from './business-settings.validator';

export interface BusinessSettingsDto {
  businessName: string;
  businessEmail: string;
  ownerName: string;
  canEdit: boolean;
}

export interface BusinessRequester {
  userId: string;
  businessId: string;
}

export function createBusinessSettingsService(
  repository: BusinessSettingsRepository,
  db: AuthDatabase,
  tokenService: TokenService,
  passwordService: PasswordService = defaultPasswordService,
) {
  // Permissions come from the database, not from the (possibly stale) access token.
  async function requireMemberRole({ businessId, userId }: BusinessRequester): Promise<string> {
    const role = await repository.findMemberRole(businessId, userId);
    if (!role) {
      throw new ForbiddenError('You are not an active member of this business.', 'NOT_A_MEMBER');
    }
    return role;
  }

  async function load(businessId: string) {
    const record = await repository.findSettings(businessId);
    if (!record) {
      throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');
    }
    return record;
  }

  async function getSettings(requester: BusinessRequester): Promise<BusinessSettingsDto> {
    const role = await requireMemberRole(requester);
    const record = await load(requester.businessId);
    return {
      businessName: record.businessName,
      businessEmail: record.businessEmail,
      ownerName: record.ownerName,
      canEdit: role === 'OWNER',
    };
  }

  async function updateSettings(
    requester: BusinessRequester,
    input: UpdateBusinessSettingsInput,
  ): Promise<BusinessSettingsDto> {
    if ((await requireMemberRole(requester)) !== 'OWNER') {
      throw new ForbiddenError('Only the business owner can change these details.', 'OWNER_ONLY');
    }
    const record = await load(requester.businessId);

    if (
      await repository.isNameOrEmailTaken(
        requester.businessId,
        input.businessName,
        input.businessEmail,
      )
    ) {
      throw new ConflictError(
        'Another business already uses this name or email address.',
        'BUSINESS_ALREADY_EXISTS',
      );
    }

    await repository.updateSettings(requester.businessId, record.ownerUserId, input);
    await invalidateBusinessDashboardCache();
    return getSettings(requester);
  }

  /** Changes the signed-in user's own password and ends all of their sessions. */
  async function changePassword(
    userId: string,
    input: ChangeBusinessPasswordInput,
  ): Promise<void> {
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundError('User account not found.', 'USER_NOT_FOUND');
    }

    if (!(await passwordService.verify(input.currentPassword, user.passwordHash))) {
      // 400, not 401: a wrong password must not make the client refresh or sign out.
      throw new BadRequestError('Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
    }

    await db.user.update({
      where: { id: userId },
      data: { passwordHash: await passwordService.hash(input.newPassword) },
    });

    // Same strategy as password reset: revoke refresh tokens and pending reset codes.
    await db.passwordResetOtp.updateMany({
      where: { userId, status: { in: ['PENDING', 'VERIFIED'] } },
      data: { status: 'INVALIDATED' },
    });
    await tokenService.revokeAllUserTokens(userId, 'PASSWORD_CHANGE');
  }

  return { getSettings, updateSettings, changePassword };
}

export type BusinessSettingsService = ReturnType<typeof createBusinessSettingsService>;
