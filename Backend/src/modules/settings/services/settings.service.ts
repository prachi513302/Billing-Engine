import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../../utils/app-error';
import {
  PasswordService,
  defaultPasswordService,
} from '../../auth/services/password.service';
import type { TokenService } from '../../auth/services/token.service';
import type {
  AdminProfileDto,
  SettingsRepository,
} from '../repositories/settings.repository';
import {
  removeUploadedFileSafely,
  saveValidatedImage,
} from '../utils/upload.utils';
import type {
  ChangePasswordInput,
  UpdateProfileInput,
} from '../validators/settings.validator';

export function createSettingsService(
  repository: SettingsRepository,
  passwordService: PasswordService = defaultPasswordService,
  tokenService?: TokenService,
) {
  async function getProfile(userId: string): Promise<AdminProfileDto> {
    const profile = await repository.getAdminProfile(userId);
    if (!profile) {
      throw new NotFoundError('Admin profile not found.', 'USER_NOT_FOUND');
    }
    return profile;
  }

  async function updateProfile(
    userId: string,
    input: UpdateProfileInput,
    uploadedPhoto?: Express.Multer.File,
    removePhoto = false,
  ): Promise<AdminProfileDto> {
    const existing = await repository.getAdminProfile(userId);
    if (!existing) {
      throw new NotFoundError('Admin profile not found.', 'USER_NOT_FOUND');
    }

    const emailConflictId = await repository.findUserIdByEmailExcluding(input.email, userId);
    if (emailConflictId) {
      throw new ConflictError(
        'Another account is already using this email address.',
        'EMAIL_ALREADY_EXISTS',
      );
    }

    let nextPhotoUrl: string | null | undefined;
    let updatePhoto = false;

    if (uploadedPhoto) {
      nextPhotoUrl = saveValidatedImage(uploadedPhoto, 'profiles');
      updatePhoto = true;
    } else if (removePhoto) {
      nextPhotoUrl = null;
      updatePhoto = true;
    }

    const updated = await repository.updateAdminProfile({
      userId,
      fullName: input.fullName,
      email: input.email,
      phoneNumber: input.phoneNumber,
      profilePhotoUrl: nextPhotoUrl,
      updatePhoto,
    });

    if (!updated) {
      if (nextPhotoUrl) removeUploadedFileSafely(nextPhotoUrl);
      throw new NotFoundError('Admin profile not found.', 'USER_NOT_FOUND');
    }

    if (updatePhoto && existing.profilePhotoUrl && existing.profilePhotoUrl !== nextPhotoUrl) {
      removeUploadedFileSafely(existing.profilePhotoUrl);
    }

    return updated;
  }

  async function changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const userRow = await repository.getAdminPasswordHash(userId);
    if (!userRow) {
      throw new NotFoundError('Admin account not found.', 'USER_NOT_FOUND');
    }

    const matches = await passwordService.verify(input.currentPassword, userRow.passwordHash);
    if (!matches) {
      throw new BadRequestError(
        'Current password is incorrect.',
        'INVALID_CURRENT_PASSWORD',
      );
    }

    const newHash = await passwordService.hash(input.newPassword);
    await repository.updateAdminPassword(userId, newHash);
    // Sign out every session, so a stolen refresh token stops working.
    await tokenService?.revokeAllUserTokens(userId, 'PASSWORD_CHANGE');
  }

  return {
    getProfile,
    updateProfile,
    changePassword,
  };
}

export type SettingsService = ReturnType<typeof createSettingsService>;
