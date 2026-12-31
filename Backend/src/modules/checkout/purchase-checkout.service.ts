/**
 * Customer -> Business: a customer pays a business through Razorpay Route.
 * There is deliberately no other way to pay: no plain order and no manual
 * payout. Payment success and settlement are separate states.
 */
import type { QueryResultRow } from 'pg';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { getRazorpayClient } from '../../config/razorpay';
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableEntityError,
} from '../../utils/app-error';
import type { AuthenticatedContext } from '../auth/types/auth.types';
import type { PublicOfferingDto, StorefrontRepository } from '../storefront/storefront.repository';
import { addBillingCycle, addDays, toNullableIso, toNumber } from '../subscription/subscription.utils';
import type { CheckoutRepository } from './checkout.repository';
import type { VerifyPaymentInput } from './checkout.validation';
import {
  assertCheckoutSignature,
  assertPaymentCaptured,
  callRazorpay,
  describeGatewayError,
  findOrderOutcome,
  normalizeContact,
  publicKeyId,
  toPaise,
} from './razorpay-gateway';

export interface GatewayTransfer {
  id: string;
  recipient?: string;
  source?: string;
  amount?: number | string;
  status?: string;
  error?: { description?: string | null } | null;
}

type RouteBlock =
  | 'ROUTE_DISABLED'
  | 'NO_LINKED_ACCOUNT'
  | 'NOT_ENABLED_BY_ADMIN'
  | 'ACCOUNT_CHECK_FAILED'
  | 'ACCOUNT_SUSPENDED';

const BLOCK_MESSAGES: Record<RouteBlock, string> = {
  ROUTE_DISABLED: 'Razorpay Route is switched off for the platform.',
  NO_LINKED_ACCOUNT: 'This business has no Linked Account.',
  NOT_ENABLED_BY_ADMIN: 'Route has not been enabled for this business.',
  ACCOUNT_CHECK_FAILED: 'Razorpay could not confirm the Linked Account.',
  ACCOUNT_SUSPENDED: 'The Linked Account is suspended.',
};

const UNAVAILABLE = 'Online payment is not available for this business yet.';

/** Order responses give transfers as an array; fetch responses as a collection. */
const transferList = (value: unknown): GatewayTransfer[] =>
  Array.isArray(value) ? value : ((value as { items?: GatewayTransfer[] } | null)?.items ?? []);

function billingPeriodOf(offering: PublicOfferingDto): string {
  if (offering.type === 'SUBSCRIPTION') {
    return `${offering.billingIntervalUnit}:${offering.billingIntervalCount}`;
  }
  if (offering.accessType === 'FIXED_DURATION') return `DAYS:${offering.accessDurationDays}`;
  return offering.accessType === 'LIFETIME' ? 'LIFETIME' : 'SERVICE';
}

function accessEndsAt(billingPeriod: string, from: Date): Date | null {
  const [unit, count] = billingPeriod.split(':');
  if (unit === 'DAYS') return addDays(from, Number(count));
  if (unit !== 'MONTH' && unit !== 'YEAR') return null;
  let end = from;
  for (let i = 0; i < Number(count); i += 1) {
    end = addBillingCycle(end, unit === 'YEAR' ? 'YEARLY' : 'MONTHLY');
  }
  return end;
}

export function purchaseView(row: QueryResultRow) {
  return {
    id: String(row.id),
    orderId: String(row.razorpay_order_id),
    offeringId: String(row.offering_id),
    offeringName: String(row.offering_name),
    offeringType: String(row.offering_type),
    amount: toNumber(row.amount),
    currency: String(row.currency),
    billingPeriod: String(row.billing_period ?? ''),
    accessEndsAt: toNullableIso(row.access_ends_at),
    paymentStatus: String(row.status),
    settlementStatus: String(row.settlement_status),
    paidAt: toNullableIso(row.paid_at),
    createdAt: toNullableIso(row.created_at),
  };
}

export function createPurchaseCheckoutService(
  repo: CheckoutRepository,
  storefront: StorefrontRepository,
) {
  /** The single gate every customer payment has to pass. */
  async function checkRoute(
    business: QueryResultRow,
  ): Promise<{ blocked: RouteBlock | null; accountStatus: string | null }> {
    const blocked = (reason: RouteBlock, accountStatus: string | null = null) => ({
      blocked: reason,
      accountStatus,
    });
    if (!env.RAZORPAY_ROUTE_ENABLED) return blocked('ROUTE_DISABLED');
    if (!business.razorpay_account_id) return blocked('NO_LINKED_ACCOUNT');
    if (!business.razorpay_route_enabled) return blocked('NOT_ENABLED_BY_ADMIN');

    let status: string;
    try {
      const account = await getRazorpayClient().accounts.fetch(String(business.razorpay_account_id));
      status = String(account.status);
    } catch (error) {
      logger.warn(
        { businessId: business.id, ...describeGatewayError(error) },
        'Linked Account check failed.',
      );
      return blocked('ACCOUNT_CHECK_FAILED');
    }
    return status === 'suspended'
      ? blocked('ACCOUNT_SUSPENDED', status)
      : { blocked: null, accountStatus: status };
  }

  async function openBusiness(slug: string) {
    const business = await repo.findBusinessBySlug(slug);
    if (!business) throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');
    if (business.status !== 'ACTIVE' || business.is_public_website_enabled === false) {
      throw new ForbiddenError('This business website is currently unavailable.', 'STOREFRONT_UNAVAILABLE');
    }
    return business;
  }

  const unavailable = () => new AppError(409, UNAVAILABLE, 'CHECKOUT_UNAVAILABLE');

  /** Only a transfer Razorpay reports as processed counts as settled. */
  async function syncSettlement(purchase: QueryResultRow): Promise<void> {
    if (purchase.status !== 'SUCCESS' || purchase.settlement_status === 'TRANSFERRED') return;
    try {
      const order = await getRazorpayClient().orders.fetchTransferOrder(
        String(purchase.razorpay_order_id),
      );
      const transfer = transferList((order as unknown as { transfers?: unknown }).transfers).find(
        (t) => isForPurchase(t, purchase),
      );
      if (transfer) await applyTransfer(purchase, transfer);
    } catch (error) {
      logger.warn(
        { purchaseId: purchase.id, ...describeGatewayError(error) },
        'Could not read transfer status.',
      );
    }
  }

  const isForPurchase = (transfer: GatewayTransfer, purchase: QueryResultRow) =>
    transfer.recipient === purchase.linked_account_id &&
    Number(transfer.amount) === toPaise(toNumber(purchase.amount));

  async function applyTransfer(purchase: QueryResultRow, transfer: GatewayTransfer): Promise<void> {
    const status = String(transfer.status);
    const settlement =
      status === 'processed'
        ? 'TRANSFERRED'
        : ['failed', 'reversed', 'partially_reversed'].includes(status)
          ? 'FAILED'
          : 'PENDING';

    // A late "failed" or "pending" must not undo a confirmed transfer; a reversal does.
    if (purchase.settlement_status === 'TRANSFERRED' && !status.endsWith('reversed')) return;

    await repo.setSettlement(
      String(purchase.id),
      settlement,
      transfer.id,
      settlement === 'FAILED' ? transfer.error?.description || `Transfer ${status}.` : null,
    );
  }

  async function createOrder(auth: AuthenticatedContext, slug: string, offeringId: string) {
    const business = await openBusiness(slug);
    const [offering, user] = await Promise.all([
      storefront.findPublicOfferingById(String(business.id), offeringId),
      repo.findUser(auth.userId),
    ]);
    if (!offering || !user) throw new NotFoundError('This offering is not available.', 'OFFERING_NOT_FOUND');
    if (offering.type === 'FREE_TRIAL') {
      throw new BadRequestError('Free trials do not need payment.', 'FREE_TRIAL_NO_PAYMENT');
    }
    const price = toNumber(offering.price);
    if (price < 1 || offering.currency !== 'INR') {
      throw new BadRequestError('This offering cannot be paid online.', 'OFFERING_NOT_PAYABLE');
    }
    if ((await checkRoute(business)).blocked) throw unavailable();

    const account = String(business.razorpay_account_id);
    await storefront.linkBusinessCustomer(String(business.id), auth.userId);

    return repo.withLock(`purchase:${auth.userId}:${offering.id}`, async () => {
      if (await repo.findActivePurchase(auth.userId, offering.id)) {
        throw new ConflictError('You have already purchased this.', 'ALREADY_PURCHASED');
      }

      let orderId: string | null = null;
      const pending = await repo.findPendingPurchase(auth.userId, offering.id);
      if (pending) {
        const oldOrderId = String(pending.razorpay_order_id);
        const outcome = await findOrderOutcome(oldOrderId, toNumber(pending.amount));
        if (outcome.capturedPaymentId) {
          await fulfil(oldOrderId, outcome.capturedPaymentId);
          throw new ConflictError('You have already paid for this.', 'ALREADY_PURCHASED');
        }
        if (toNumber(pending.amount) === price && pending.linked_account_id === account) {
          orderId = oldOrderId;
        } else {
          await repo.markPurchaseFailed(oldOrderId, 'Replaced: the price or account changed.');
        }
      }

      if (!orderId) {
        let order;
        try {
          order = await getRazorpayClient().orders.create({
            amount: toPaise(price),
            currency: 'INR',
            notes: { flow: 'CUSTOMER_PURCHASE', businessId: String(business.id) },
            transfers: [{ account, amount: toPaise(price), currency: 'INR' }],
          });
        } catch (error) {
          logger.error(
            { businessId: business.id, ...describeGatewayError(error) },
            'Razorpay rejected the Route order.',
          );
          throw new AppError(502, UNAVAILABLE, 'CHECKOUT_UNAVAILABLE');
        }

        const transfer = transferList((order as unknown as { transfers?: unknown }).transfers).find(
          (t) => t.recipient === account,
        );
        if (!transfer) {
          logger.error({ businessId: business.id, orderId: order.id }, 'Order has no Route transfer.');
          throw new AppError(502, UNAVAILABLE, 'CHECKOUT_UNAVAILABLE');
        }

        orderId = order.id;
        await repo.insertPurchase({
          businessId: String(business.id),
          customerId: auth.userId,
          offeringId: offering.id,
          offeringName: offering.name,
          offeringType: offering.type,
          amount: price,
          currency: 'INR',
          billingPeriod: billingPeriodOf(offering),
          linkedAccountId: account,
          orderId,
          transferId: transfer.id,
        });
      }

      return {
        keyId: publicKeyId(),
        orderId,
        amount: toPaise(price),
        currency: 'INR',
        description: offering.name,
        businessName: String(business.name),
        prefill: {
          name: user.full_name,
          email: user.email,
          contact: normalizeContact(user.phone_number),
        },
      };
    });
  }

  /** The single path to a paid purchase: browser verify, webhook and status check all use it. */
  async function fulfil(orderId: string, razorpayPaymentId: string): Promise<void> {
    await repo.withLock(`order:${orderId}`, async () => {
      const existing = await repo.findPurchaseByOrder(orderId);
      if (!existing || existing.status === 'SUCCESS') return;
      await repo.markPurchaseSuccess(
        orderId,
        razorpayPaymentId,
        accessEndsAt(String(existing.billing_period), new Date()),
      );
    });
    const paid = await repo.findPurchaseByOrder(orderId);
    if (paid) await syncSettlement(paid);
  }

  /** Another customer's or business's order is reported as missing. */
  async function ownPurchase(auth: AuthenticatedContext, slug: string, orderId: string) {
    const business = await repo.findBusinessBySlug(slug);
    const purchase = await repo.findPurchaseByOrder(orderId);
    if (!business || !purchase || purchase.customer_id !== auth.userId || purchase.business_id !== business.id) {
      throw new NotFoundError('Purchase not found.', 'PURCHASE_NOT_FOUND');
    }
    return purchase;
  }

  const current = async (orderId: string) => purchaseView((await repo.findPurchaseByOrder(orderId))!);

  async function requireBusiness(businessId: string) {
    const business = await repo.findBusiness(businessId);
    if (!business) throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');
    return business;
  }

  async function routeSetup(businessId: string) {
    const business = await requireBusiness(businessId);
    const route = await checkRoute(business);
    let purchases = await repo.listPurchasesForBusiness(businessId, 50, 0);
    const unsettled = purchases.filter((p) => p.status === 'SUCCESS' && p.settlement_status === 'PENDING');
    if (unsettled.length > 0) {
      await Promise.all(unsettled.slice(0, 10).map(syncSettlement));
      purchases = await repo.listPurchasesForBusiness(businessId, 50, 0);
    }

    return {
      platformRouteEnabled: env.RAZORPAY_ROUTE_ENABLED,
      linkedAccountId: (business.razorpay_account_id as string | null) ?? null,
      accountStatus: route.accountStatus ?? (business.razorpay_account_status as string | null) ?? null,
      routeEnabled: business.razorpay_route_enabled === true,
      eligible: route.blocked === null,
      reason: route.blocked ? BLOCK_MESSAGES[route.blocked] : null,
      transfers: purchases
        .filter((p) => p.status === 'SUCCESS')
        .map((p) => ({
          ...purchaseView(p),
          transferId: (p.razorpay_transfer_id as string | null) ?? null,
          failureReason: (p.failure_reason as string | null) ?? null,
        })),
    };
  }

  return {
    createOrder,
    fulfil,
    applyTransfer,
    isForPurchase,

    async recordFailure(orderId: string, reason: string): Promise<void> {
      await repo.markPurchaseFailed(orderId, reason);
    },

    async availability(slug: string) {
      const business = await openBusiness(slug);
      const { blocked } = await checkRoute(business);
      return { available: !blocked, message: blocked ? UNAVAILABLE : null };
    },

    async verify(auth: AuthenticatedContext, slug: string, input: VerifyPaymentInput) {
      const purchase = await ownPurchase(auth, slug, input.razorpayOrderId);
      assertCheckoutSignature(input);
      await assertPaymentCaptured(input.razorpayPaymentId, input.razorpayOrderId, toNumber(purchase.amount));
      await fulfil(input.razorpayOrderId, input.razorpayPaymentId);
      return current(input.razorpayOrderId);
    },

    async status(auth: AuthenticatedContext, slug: string, orderId: string) {
      const purchase = await ownPurchase(auth, slug, orderId);
      if (purchase.status === 'SUCCESS') {
        await syncSettlement(purchase);
      } else {
        const outcome = await findOrderOutcome(orderId, toNumber(purchase.amount));
        if (outcome.capturedPaymentId) await fulfil(orderId, outcome.capturedPaymentId);
        else if (outcome.failureReason) await repo.markPurchaseFailed(orderId, outcome.failureReason);
      }
      return current(orderId);
    },

    async listForCustomer(auth: AuthenticatedContext, slug: string) {
      const business = await repo.findBusinessBySlug(slug);
      if (!business) throw new NotFoundError('Business not found.', 'BUSINESS_NOT_FOUND');
      return (await repo.listPurchasesForCustomer(auth.userId, String(business.id))).map(purchaseView);
    },

    async listForBusiness(auth: AuthenticatedContext, page: number, limit: number) {
      const rows = await repo.listPurchasesForBusiness(auth.businessId!, limit, (page - 1) * limit);
      return {
        total: Number(rows[0]?.total_count ?? 0),
        page,
        limit,
        items: rows.map((row) => ({
          ...purchaseView(row),
          customerName: String(row.customer_name),
          customerEmail: String(row.customer_email),
          customerPhone: String(row.customer_phone ?? ''),
        })),
      };
    },

    // ---------------------------------------------------------------- Admin

    routeSetup,

    async setLinkedAccount(businessId: string, accountId: string | null) {
      await requireBusiness(businessId);
      let accountStatus: string | null = null;
      if (accountId) {
        try {
          accountStatus = String((await getRazorpayClient().accounts.fetch(accountId)).status);
        } catch (error) {
          const failure = describeGatewayError(error);
          if (failure.statusCode === 400) {
            throw new UnprocessableEntityError(
              `Razorpay does not recognise this account: ${failure.description ?? 'invalid ID'}`,
              'LINKED_ACCOUNT_INVALID',
            );
          }
          // Without Route access the ID cannot be checked; Route stays off for it.
          logger.warn({ businessId, ...failure }, 'Linked Account could not be validated.');
        }
      }
      await repo.setLinkedAccount(businessId, accountId, accountStatus);
      return routeSetup(businessId);
    },

    async setRouteEnabled(businessId: string, enabled: boolean) {
      const business = await requireBusiness(businessId);
      if (enabled) {
        // Check the account itself; the platform flag is reported separately.
        if (!business.razorpay_account_id) {
          throw new ConflictError('Add the Linked Account ID first.', 'NO_LINKED_ACCOUNT');
        }
        const account = await callRazorpay('accounts.fetch', (client) =>
          client.accounts.fetch(String(business.razorpay_account_id)),
        );
        if (String(account.status) === 'suspended') {
          throw new ConflictError('The Linked Account is suspended.', 'ACCOUNT_SUSPENDED');
        }
      }
      await repo.setRouteEnabled(businessId, enabled);
      return routeSetup(businessId);
    },
  };
}

export type PurchaseCheckoutService = ReturnType<typeof createPurchaseCheckoutService>;
