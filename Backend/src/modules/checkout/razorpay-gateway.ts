//Database Access Layer

/** Razorpay calls and checks shared by both checkout flows. */
import { validatePaymentVerification } from 'razorpay/dist/utils/razorpay-utils';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { getCustomerRazorpayClient, getRazorpayClient } from '../../config/razorpay';
import { AppError, BadRequestError, ServiceUnavailableError } from '../../utils/app-error';
import type { VerifyPaymentInput } from './checkout.validation';

export const toPaise = (amount: number): number => Math.round(amount * 100);

/** Keeps valid E.164 or 10-digit Indian mobile numbers; omits malformed values. */
export function normalizeContact(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value.trim().replace(/[\s\-()]/g, '');
  if (/^\+[1-9]\d{9,14}$/.test(cleaned)) return cleaned;
  if (/^[6-9]\d{9}$/.test(cleaned)) return `+91${cleaned}`;
  return undefined;
}

/** One Razorpay account. Every call about an order must use the account that created it. */
export interface RazorpayAccount {
  keyId: () => string;
  secret: () => string;
  client: () => ReturnType<typeof getRazorpayClient>;
}

/** Plan payments and Route orders. */
export const platformAccount: RazorpayAccount = {
  keyId: () => env.RAZORPAY_KEY_ID?.trim() ?? '',
  secret: () => env.RAZORPAY_KEY_SECRET?.trim() ?? '',
  client: () => getRazorpayClient(),
};

/** Customer payments made while Route is off. */
export const customerAccount: RazorpayAccount = {
  keyId: () => env.RAZORPAY_KEY_ID_BUSINESS_ADMIN?.trim() ?? '',
  secret: () => env.RAZORPAY_KEY_SECRET_BUSINESS_ADMIN?.trim() ?? '',
  client: () => getCustomerRazorpayClient(),
};

/** The key ID is the only Razorpay credential the browser ever receives. */
export const publicKeyId = (account = platformAccount): string => account.keyId();

export function describeGatewayError(error: unknown) {
  const failure = (error ?? {}) as { statusCode?: number; error?: { description?: string } };
  return {
    statusCode: failure.statusCode,
    description: failure.error?.description ?? (error instanceof Error ? error.message : undefined),
  };
}

/** Runs a Razorpay request, turning SDK failures into a safe 502. */
export async function callRazorpay<T>(
  action: string,
  request: (client: ReturnType<typeof getRazorpayClient>) => Promise<T>,
  account = platformAccount,
): Promise<T> {
  const client = account.client();
  try {
    return await request(client);
  } catch (error) {
    logger.error({ action, ...describeGatewayError(error) }, 'Razorpay request failed.');
    throw new AppError(502, 'The payment service is unavailable. Please try again.', 'PAYMENT_GATEWAY_ERROR');
  }
}

export function assertCheckoutSignature(input: VerifyPaymentInput, account = platformAccount): void {
  const secret = account.secret();
  if (!secret) {
    throw new ServiceUnavailableError('Online payment is not configured.', 'RAZORPAY_NOT_CONFIGURED');
  }
  const valid = validatePaymentVerification(
    { order_id: input.razorpayOrderId, payment_id: input.razorpayPaymentId },
    input.razorpaySignature,
    secret,
  );
  if (!valid) {
    throw new BadRequestError('Payment signature is invalid.', 'INVALID_PAYMENT_SIGNATURE');
  }
}

interface GatewayPayment {
  id: string;
  order_id?: string;
  amount: number | string;
  currency: string;
  status: string;
  error_description?: string | null;
}

const matches = (payment: GatewayPayment, orderId: string, amount: number) =>
  payment.order_id === orderId && Number(payment.amount) === toPaise(amount) && payment.currency === 'INR';

/** Asks Razorpay, never the browser, whether this payment was captured for this order. */
export async function assertPaymentCaptured(
  paymentId: string,
  orderId: string,
  amount: number,
  account = platformAccount,
) {
  const payment = (await callRazorpay(
    'payments.fetch',
    (client) => client.payments.fetch(paymentId),
    account,
  )) as unknown as GatewayPayment;

  if (!matches(payment, orderId, amount)) {
    throw new BadRequestError('Payment does not match this order.', 'PAYMENT_MISMATCH');
  }
  if (payment.status !== 'captured') {
    throw new AppError(409, 'The payment has not been captured yet.', 'PAYMENT_NOT_CAPTURED');
  }
}

/** Finds out what happened to an order whose browser callback never arrived. */
export async function findOrderOutcome(orderId: string, amount: number, account = platformAccount) {
  const { items } = (await callRazorpay(
    'orders.fetchPayments',
    (client) => client.orders.fetchPayments(orderId),
    account,
  )) as unknown as { items: GatewayPayment[] };

  const captured = items.find((p) => p.status === 'captured' && matches(p, orderId, amount));
  const failed = items.length > 0 && items.every((p) => p.status === 'failed');

  return {
    capturedPaymentId: captured?.id ?? null,
    failureReason: failed ? items[0]?.error_description || 'Payment failed.' : null,
  };
}
