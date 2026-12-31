import type { AuthDatabase } from '../../config/database';
import { BadRequestError, NotFoundError } from '../../utils/app-error';
import { PasswordService, defaultPasswordService } from '../auth/services/password.service';
import type { TokenService } from '../auth/services/token.service';
import type { CustomerPortalRepository } from './customer-portal.repository';
import type {
  ChangeCustomerPasswordInput,
  CustomerInvoicesQuery,
  CustomerPaymentsQuery,
  UpdateCustomerProfileInput,
} from './customer-portal.validator';

export function createCustomerPortalService(
  repository: CustomerPortalRepository,
  db: AuthDatabase,
  tokenService: TokenService,
  passwordService: PasswordService = defaultPasswordService,
) {
  async function getDashboard(userId: string) {
    const [stats, paymentsRes, subscriptions, invoicesRes] = await Promise.all([
      repository.getOverviewStats(userId),
      repository.listPayments(userId, { page: 1, limit: 5, status: 'ALL', search: '' }),
      repository.listSubscriptions(userId),
      repository.listInvoices(userId, { page: 1, limit: 5, status: 'ALL', search: '' }),
    ]);

    return {
      stats,
      recentPayments: paymentsRes.items,
      activeSubscriptions: subscriptions.filter((item) => item.status === 'ACTIVE').slice(0, 5),
      recentInvoices: invoicesRes.items,
    };
  }

  function listPayments(userId: string, query: CustomerPaymentsQuery) {
    return repository.listPayments(userId, query);
  }

  function listSubscriptions(userId: string) {
    return repository.listSubscriptions(userId);
  }

  function listInvoices(userId: string, query: CustomerInvoicesQuery) {
    return repository.listInvoices(userId, query);
  }

  async function getSettings(userId: string) {
    const profile = await repository.getProfileSettings(userId);
    if (!profile) {
      throw new NotFoundError('Customer account not found.', 'USER_NOT_FOUND');
    }
    return profile;
  }

  async function updateSettings(userId: string, input: UpdateCustomerProfileInput) {
    const updated = await repository.updateProfileSettings(userId, input);
    if (!updated) {
      throw new NotFoundError('Customer account not found.', 'USER_NOT_FOUND');
    }
    return updated;
  }

  /** Changes the signed-in customer's own password and revokes all active sessions. */
  async function changePassword(
    userId: string,
    input: ChangeCustomerPasswordInput,
  ): Promise<void> {
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundError('Customer account not found.', 'USER_NOT_FOUND');
    }

    if (!(await passwordService.verify(input.currentPassword, user.passwordHash))) {
      // 400 (not 401) so the client does not trigger a refresh or forced sign-out.
      throw new BadRequestError('Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
    }

    await db.user.update({
      where: { id: userId },
      data: { passwordHash: await passwordService.hash(input.newPassword) },
    });

    await db.passwordResetOtp.updateMany({
      where: { userId, status: { in: ['PENDING', 'VERIFIED'] } },
      data: { status: 'INVALIDATED' },
    });
    await tokenService.revokeAllUserTokens(userId, 'PASSWORD_CHANGE');
  }

  return {
    getDashboard,
    listPayments,
    listSubscriptions,
    listInvoices,
    getSettings,
    updateSettings,
    changePassword,
  };
}

export type CustomerPortalService = ReturnType<typeof createCustomerPortalService>;
