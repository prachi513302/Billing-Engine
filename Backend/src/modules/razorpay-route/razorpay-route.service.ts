
import { createHash } from 'node:crypto';
import type { AuthDatabase } from '../../config/database';
import { razorpay } from '../../config/razorpay';
import type { CreateLinkedAccountInput } from './razorpay-route.validation';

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
        throw new Error('Business not found');
      }

      // 2. Prevent duplicate linked-account creation.
      if (business.razorpayAccountId) {
        throw new Error(
          'This business already has a Razorpay linked account.',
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
        throw new Error(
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
        throw new Error(
          'Business contact or address details are incomplete.',
        );
      }

      const state = business.state.trim();

      if (state.length < 2 || state.length > 32) {
        throw new Error(
          'State must contain between 2 and 32 characters.',
        );
      }

      if (country === 'IN' && !/^\d{6}$/.test(input.postalCode)) {
        throw new Error(
          'Indian PIN code must contain exactly 6 digits.',
        );
      }

      // 6. Atomically claim linked-account creation.
      const claimed = await db.business.claimRazorpayRouteCreation({
        where: { id: businessId },
      });

      if (!claimed) {
        throw new Error(
          'Linked account already exists, is being created, or requires reconciliation.',
        );
      }

      // 7. Create the Razorpay linked account.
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
        console.error(
          'Razorpay linked account creation failed or has an unknown outcome.',
          {
            businessId,
            referenceId,
            error,
          },
        );

        try {
          await db.business.updateRazorpayRoute({
            where: { id: businessId },
            data: {
              razorpayAccountId: null,
              razorpayAccountStatus: null,
              razorpayOnboardingStatus: 'REQUIRES_RECONCILIATION',
            },
          });
        } catch (databaseError) {
          console.error(
            'Could not update linked account recovery status.',
            databaseError,
          );
        }

        throw new Error(
          'Linked account creation could not be confirmed. Please contact support before retrying.',
        );
      }

      // 8. Save the created account in PostgreSQL.
      try {
        await db.business.updateRazorpayRoute({
          where: { id: businessId },
          data: {
            razorpayAccountId: account.id,
            razorpayAccountStatus: account.status,
            razorpayOnboardingStatus: 'PENDING',
          },
        });
      } catch (error) {
        console.error(
          'Razorpay account created, but database update failed.',
          {
            businessId,
            referenceId,
            razorpayAccountId: account.id,
            error,
          },
        );

        throw new Error(
          'Linked account was created in Razorpay but could not be saved locally. Please contact support.',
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
