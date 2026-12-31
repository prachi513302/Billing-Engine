import { createHash } from 'node:crypto';
import type { AuthDatabase } from '../../config/database';
import { logger } from '../../config/logger';
import { getRazorpayClient } from '../../config/razorpay';
import {
  AppError,
  ConflictError,
  NotFoundError,
  UnprocessableEntityError,
} from '../../utils/app-error';
import type { CreateLinkedAccountInput } from './razorpay-route.validation';

/** Error shape thrown by the Razorpay SDK. Network failures do not have it. */
interface RazorpayFailure {
  statusCode?: number;
  error?: { code?: string; description?: string; reason?: string; field?: string };
}

function describeFailure(error: unknown) {
  const failure = (error ?? {}) as RazorpayFailure;

  return {
    statusCode: failure.statusCode,
    code: failure.error?.code,
    reason: failure.error?.reason,
    field: failure.error?.field,
    description:
      failure.error?.description ??
      (error instanceof Error ? error.message : undefined),
  };
}

/**
 * True only when Razorpay answered that it did not create the account.
 * "Already exists" means an account is there, so it must be reconciled.
 */
function isDefinitiveRejection(failure: ReturnType<typeof describeFailure>) {
  return (
    [400, 401, 403].includes(failure.statusCode ?? 0) &&
    !/already exists/i.test(failure.description ?? '')
  );
}

export function createRazorpayRouteService(db: AuthDatabase) {
  return {
    createLinkedAccount: async (
      businessId: string,
      input: CreateLinkedAccountInput,
    ) => {
      // 1. Find the business.
      const business = await db.business.findUnique({
        where: { id: businessId },
      });

      if (!business) {
        throw new NotFoundError('Business not found', 'BUSINESS_NOT_FOUND');
      }

      // 2. Prevent duplicate linked-account creation.
      if (business.razorpayAccountId) {
        throw new ConflictError(
          'This business already has a Razorpay linked account.',
          'LINKED_ACCOUNT_EXISTS',
        );
      }

      // 3. Generate a stable 20-character reference ID.
      const referenceId = `b_${createHash('sha256')
        .update(businessId)
        .digest('hex')
        .slice(0, 18)}`;

      // 4. Validate phone number.
      const phone = String(business.phone ?? '').replace(/\D/g, '');

      if (phone.length < 8 || phone.length > 15) {
        throw new UnprocessableEntityError(
          'Business phone number must contain 8 to 15 digits.',
        );
      }

      // 5. Validate contact and address details.
      const country =
        business.country?.trim().toUpperCase() === 'INDIA'
          ? 'IN'
          : business.country?.trim();

      if (
        !business.email ||
        !business.city ||
        !business.state ||
        !country
      ) {
        throw new UnprocessableEntityError(
          'Business contact or address details are incomplete.',
        );
      }

      const state = business.state.trim();

      if (state.length < 2 || state.length > 32) {
        throw new UnprocessableEntityError(
          'State must contain between 2 and 32 characters.',
        );
      }

      if (country === 'IN' && !/^\d{6}$/.test(input.postalCode)) {
        throw new UnprocessableEntityError(
          'Indian PIN code must contain exactly 6 digits.',
        );
      }

      // Fails here, before the claim, when Razorpay is not configured.
      const razorpay = getRazorpayClient();

      // 6. Atomically claim linked-account creation.
      const claimed = await db.business.claimRazorpayRouteCreation({
        where: { id: businessId },
        data: { razorpayReferenceId: referenceId },
      });

      if (!claimed) {
        throw new ConflictError(
          'Linked account already exists, is being created, or requires reconciliation.',
          'LINKED_ACCOUNT_NOT_CLAIMABLE',
        );
      }

      const saveState = (
        razorpayOnboardingStatus: string,
        razorpayAccountId: string | null = null,
        razorpayAccountStatus: string | null = null,
      ) =>
        db.business.updateRazorpayRoute({
          where: { id: businessId },
          data: {
            razorpayAccountId,
            razorpayAccountStatus,
            razorpayOnboardingStatus,
            razorpayReferenceId: referenceId,
          },
        });

      // 7. Create the Razorpay linked account. Never retried automatically.
      let account;

      try {
        account = await razorpay.accounts.create({
          type: 'route',
          reference_id: referenceId,
          email: business.email,
          phone,
          legal_business_name: input.legalBusinessName,
          customer_facing_business_name: business.name,
          business_type: input.businessType,
          contact_name: input.contactName,
          profile: {
            category: input.category,
            subcategory: input.subcategory,
            ...(input.businessModel
              ? { business_model: input.businessModel }
              : {}),
            addresses: {
              registered: {
                street1: input.street1,
                street2: input.street2 ?? '',
                city: business.city.trim(),
                state,
                postal_code: input.postalCode,
                country,
              },
            },
          },
        });
      } catch (error) {
        const failure = describeFailure(error);
        const rejected = isDefinitiveRejection(failure);

        logger.error(
          { businessId, referenceId, ...failure },
          rejected
            ? 'Razorpay rejected linked account creation.'
            : 'Razorpay linked account creation has an unknown outcome.',
        );

        try {
          await saveState(rejected ? 'NOT_STARTED' : 'REQUIRES_RECONCILIATION');
        } catch (databaseError) {
          // The row stays CREATING, which also blocks further attempts.
          logger.error(
            { businessId, referenceId, err: databaseError },
            'Could not update linked account recovery status.',
          );
        }

        // Only a 400 describes the submitted details; 401/403 are our own setup.
        if (rejected && failure.statusCode === 400) {
          throw new UnprocessableEntityError(
            `Razorpay rejected the details: ${failure.description ?? 'invalid request'}`,
            'RAZORPAY_REJECTED',
          );
        }

        if (rejected) {
          throw new AppError(
            502,
            'Online payment onboarding is unavailable right now. Please contact support.',
            'RAZORPAY_UNAVAILABLE',
          );
        }

        throw new AppError(
          502,
          `Linked account creation could not be confirmed. Please contact support with reference ${referenceId} before retrying.`,
          'LINKED_ACCOUNT_UNCONFIRMED',
        );
      }

      // 8. Save the created account. Retrying this local write is safe.
      try {
        try {
          await saveState('PENDING', account.id, account.status);
        } catch {
          await saveState('PENDING', account.id, account.status);
        }
      } catch (error) {
        logger.error(
          { businessId, referenceId, razorpayAccountId: account.id, err: error },
          'Razorpay account created, but database update failed.',
        );

        throw new AppError(
          500,
          `Linked account was created in Razorpay but could not be saved locally. Please contact support with reference ${referenceId}.`,
          'LINKED_ACCOUNT_NOT_SAVED',
        );
      }

      // 9. Return safe response.
      return {
        message: 'Razorpay linked account created successfully.',
        onboardingStatus: 'PENDING',
        accountStatus: account.status,
      };
    },
  };
}
