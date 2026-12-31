/** Razorpay webhooks: one signed entry point that hands events to the right flow. */
import crypto from 'crypto';
import { validateWebhookSignature } from 'razorpay/dist/utils/razorpay-utils';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { BadRequestError, ServiceUnavailableError } from '../../utils/app-error';
import { toNumber } from '../subscription/subscription.utils';
import type { CheckoutRepository } from './checkout.repository';
import type { GatewayTransfer, PurchaseCheckoutService } from './purchase-checkout.service';
import { toPaise } from './razorpay-gateway';
import type { SubscriptionCheckoutService } from './subscription-checkout.service';

interface WebhookPayment {
  id: string;
  order_id?: string;
  amount: number;
  currency: string;
  status: string;
  error_description?: string | null;
}

interface WebhookBody {
  event?: string;
  payload?: {
    payment?: { entity?: WebhookPayment };
    transfer?: { entity?: GatewayTransfer };
  };
}

export function createWebhookService(
  repo: CheckoutRepository,
  subscriptions: SubscriptionCheckoutService,
  purchases: PurchaseCheckoutService,
) {
  async function onPayment(
    event: string,
    payment: WebhookPayment,
    customerOnly: boolean,
  ): Promise<void> {
    if (!payment.order_id) return;
    const planPayment = customerOnly ? null : await repo.findPlanPaymentByOrder(payment.order_id);
    const purchase = planPayment ? null : await repo.findPurchaseByOrder(payment.order_id);
    if (customerOnly && purchase?.linked_account_id) return;
    const record = planPayment ?? purchase;
    if (!record) return;
    const flow = planPayment ? subscriptions : purchases;

    if (event === 'payment.failed') {
      await flow.recordFailure(payment.order_id, payment.error_description || 'Payment failed.');
      return;
    }
    const matches =
      payment.status === 'captured' &&
      payment.currency === 'INR' &&
      Number(payment.amount) === toPaise(toNumber(record.amount));
    if (!matches) {
      logger.error({ orderId: payment.order_id, event }, 'Webhook payment does not match the order.');
      return;
    }
    await flow.fulfil(payment.order_id, payment.id);
  }

  async function onTransfer(transfer: GatewayTransfer): Promise<void> {
    const purchase = await repo.findPurchaseForTransfer(transfer.id, String(transfer.source ?? ''));
    if (!purchase) return;
    if (!purchases.isForPurchase(transfer, purchase)) {
      logger.error({ transferId: transfer.id }, 'Transfer does not match the purchase.');
      return;
    }
    await purchases.applyTransfer(purchase, transfer);
  }

  async function handle(body: WebhookBody, customerOnly: boolean): Promise<void> {
    const event = body.event ?? '';
    const payment = body.payload?.payment?.entity;
    const transfer = body.payload?.transfer?.entity;

    if (['payment.captured', 'order.paid', 'payment.failed'].includes(event) && payment) {
      await onPayment(event, payment, customerOnly);
    } else if (!customerOnly && ['transfer.processed', 'transfer.failed'].includes(event) && transfer) {
      await onTransfer(transfer);
    }
  }

  return {
    async receive(rawBody: string, signature: string, eventId: string): Promise<void> {
      const platformSecret = env.RAZORPAY_WEBHOOK_SECRET?.trim();
      const customerSecret = env.RAZORPAY_WEBHOOK_SECRET_BUSINESS_ADMIN?.trim();
      if (!platformSecret && !customerSecret) {
        throw new ServiceUnavailableError('Webhooks are not configured.', 'WEBHOOK_NOT_CONFIGURED');
      }
      const signedWith = (secret?: string) =>
        Boolean(signature && secret && validateWebhookSignature(rawBody, signature, secret));
      const fromPlatform = signedWith(platformSecret);
      if (!fromPlatform && !signedWith(customerSecret)) {
        throw new BadRequestError('Invalid webhook signature.', 'INVALID_WEBHOOK_SIGNATURE');
      }

      const body = JSON.parse(rawBody) as WebhookBody;
      const id = (eventId || crypto.createHash('sha256').update(rawBody).digest('hex')).slice(0, 100);
      if (!(await repo.startWebhookEvent(id, String(body.event ?? 'unknown').slice(0, 80)))) return;

      try {
        await handle(body, !fromPlatform);
      } catch (error) {
        // Left as FAILED so that Razorpay's redelivery processes it again.
        await repo.finishWebhookEvent(id, error instanceof Error ? error.message : String(error));
        throw error;
      }
      await repo.finishWebhookEvent(id, null);
    },
  };
}

export type WebhookService = ReturnType<typeof createWebhookService>;
