import Razorpay from 'razorpay';
import { env } from './env';
import { ServiceUnavailableError } from '../utils/app-error';

let client: Razorpay | null = null;

// Created on first use so the rest of the API still starts without Razorpay keys.
export function getRazorpayClient(): Razorpay {
  if (!client) {
    const keyId = env.RAZORPAY_KEY_ID?.trim();
    const keySecret = env.RAZORPAY_KEY_SECRET?.trim();

    if (!keyId || !keySecret) {
      throw new ServiceUnavailableError(
        'Online payment onboarding is not configured.',
        'RAZORPAY_NOT_CONFIGURED',
      );
    }

    client = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }

  return client;
}

let customerClient: Razorpay | null = null;

/** The account customers pay into while Route is off. */
export function getCustomerRazorpayClient(): Razorpay {
  if (!customerClient) {
    const keyId = env.RAZORPAY_KEY_ID_BUSINESS_ADMIN?.trim();
    const keySecret = env.RAZORPAY_KEY_SECRET_BUSINESS_ADMIN?.trim();

    if (!keyId || !keySecret) {
      throw new ServiceUnavailableError(
        'Online payment is not configured.',
        'RAZORPAY_NOT_CONFIGURED',
      );
    }

    customerClient = new Razorpay({ key_id: keyId, key_secret: keySecret });
  }

  return customerClient;
}
