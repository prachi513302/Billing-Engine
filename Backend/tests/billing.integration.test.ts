/**
 * Billing rules against a real PostgreSQL database. Set TEST_DATABASE_URL to a
 * disposable database (its name must contain "test" or "audit"); rows are left in it.
 * Skipped when the variable is not set.
 */
import crypto from 'crypto';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { initializePostgresSchema } from '../src/config/postgres-database';
import { createInvoiceService } from '../src/modules/invoice/invoice.service';
import {
  createCreditNoteSchema,
  createInvoiceSchema,
} from '../src/modules/invoice/invoice.validation';
import {
  applyDueSubscriptionChanges,
  expireEndedSubscriptions,
} from '../src/modules/subscription/subscription.lifecycle';
import { createSubscriptionService } from '../src/modules/subscription/subscription.service';
import { createSubscriptionSchema } from '../src/modules/subscription/subscription.validation';
import type { AuthenticatedContext } from '../src/modules/auth/types/auth.types';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('billing rules (PostgreSQL)', () => {
  let pool: Pool;
  let actor: AuthenticatedContext;

  beforeAll(async () => {
    const dbName = new URL(url!).pathname.slice(1);
    if (!/test|audit/i.test(dbName)) {
      throw new Error(`Refusing to run against "${dbName}": use a disposable test database.`);
    }
    pool = new Pool({ connectionString: url });
    await initializePostgresSchema(pool);
    const userId = crypto.randomUUID();
    const email = `${userId}@test.local`;
    await pool.query(
      `INSERT INTO users (id, full_name, email, password_hash, account_type, role)
       VALUES ($1, 'Test Admin', $2, 'x', 'SUPER_ADMIN', 'SUPER_ADMIN')`,
      [userId, email],
    );
    actor = { userId, email, accountType: 'SUPER_ADMIN', role: 'SUPER_ADMIN', businessId: null };
  });

  afterAll(async () => {
    await pool?.end();
  });

  async function newBusiness(): Promise<string> {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO businesses (id, name, email, phone, business_type, country, state, city, address)
       VALUES ($1, $2, $3, '9999999999', 'OTHER', 'India', 'Gujarat', 'Surat', 'Test address')`,
      [id, `Test ${id.slice(0, 8)}`, `${id}@test.local`],
    );
    return id;
  }

  async function newPlan(monthly: number): Promise<string> {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO plans (id, name, price, monthly_price, annual_price)
       VALUES ($1, $2, $3, $3, $4)`,
      [id, `plan-${id}`, monthly, monthly * 10],
    );
    return id;
  }

  async function newPayment(businessId: string, amount: number): Promise<string> {
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO payments (id, transaction_id, business_id, plan_name, amount, status, paid_at)
       VALUES ($1, $2, $3, 'Test', $4, 'SUCCESS', NOW())`,
      [id, `TXN-${id}`, businessId, amount],
    );
    return id;
  }

  async function newActiveSubscription(businessId: string, planId: string, amount = 500) {
    const paymentId = await newPayment(businessId, amount);
    const service = createSubscriptionService(pool);
    const subscription = await service.createSubscription(
      createSubscriptionSchema.parse({ businessId, planId, paymentId, status: 'ACTIVE' }),
      actor,
    );
    return { service, subscription, paymentId };
  }

  async function row(table: string, id: string) {
    return (await pool.query(`SELECT * FROM ${table} WHERE id = $1`, [id])).rows[0];
  }

  async function newInvoice(businessId: string, amount: number) {
    return createInvoiceService(pool).createInvoice(
      createInvoiceSchema.parse({
        businessId,
        taxType: 'NONE',
        issueImmediately: true,
        items: [{ name: 'Fee', quantity: 1, unitPrice: amount, taxRate: 0 }],
      }),
      actor,
    );
  }

  it('does not let one payment activate two subscriptions or renew twice', async () => {
    const businessId = await newBusiness();
    const planId = await newPlan(500);
    const { service, subscription, paymentId } = await newActiveSubscription(businessId, planId);

    await expect(
      service.createSubscription(
        createSubscriptionSchema.parse({ businessId, planId, paymentId, status: 'ACTIVE' }),
        actor,
      ),
    ).rejects.toMatchObject({ code: 'PAYMENT_ALREADY_USED' });

    await expect(
      service.updateSubscription(subscription.id, { isRenewal: true, status: 'ACTIVE' }, actor),
    ).rejects.toMatchObject({ code: 'PAYMENT_VERIFICATION_REQUIRED' });

    await expect(
      service.updateSubscription(subscription.id, { isRenewal: true, status: 'ACTIVE', paymentId }, actor),
    ).rejects.toMatchObject({ code: 'PAYMENT_ALREADY_USED' });
  });

  it('gives a reactivated expired subscription a new period', async () => {
    const businessId = await newBusiness();
    const { service, subscription } = await newActiveSubscription(businessId, await newPlan(500));
    await pool.query(
      `UPDATE subscriptions SET status = 'EXPIRED', end_date = NOW() - INTERVAL '3 days' WHERE id = $1`,
      [subscription.id],
    );

    const paymentId = await newPayment(businessId, 500);
    const updated = await service.updateSubscription(subscription.id, { status: 'ACTIVE', paymentId }, actor);

    expect(new Date(updated.endDate!).getTime()).toBeGreaterThan(Date.now() + 27 * 86_400_000);
  });

  it('completes a scheduled cancellation once it is due', async () => {
    const { service, subscription } = await newActiveSubscription(await newBusiness(), await newPlan(500));
    await service.cancelSubscription(
      subscription.id,
      { cancellationType: 'END_OF_PERIOD', reason: 'Closing down' },
      actor,
    );

    await applyDueSubscriptionChanges(pool);
    expect((await row('subscriptions', subscription.id)).status).toBe('ACTIVE');

    await pool.query(
      `UPDATE subscription_cancellations SET effective_date = NOW() - INTERVAL '1 minute' WHERE subscription_id = $1`,
      [subscription.id],
    );
    await applyDueSubscriptionChanges(pool);

    const after = await row('subscriptions', subscription.id);
    expect(after.status).toBe('CANCELLED');
    expect(after.cancelled_at).not.toBeNull();
  });

  it('applies a scheduled upgrade once it is due', async () => {
    const { service, subscription } = await newActiveSubscription(await newBusiness(), await newPlan(500));
    const newPlanId = await newPlan(900);
    await service.upgradeSubscription(
      subscription.id,
      { newPlanId, effectiveMode: 'NEXT_BILLING_CYCLE' },
      actor,
    );
    expect(Number((await row('subscriptions', subscription.id)).amount)).toBe(500);

    await pool.query(
      `UPDATE subscription_changes SET effective_date = NOW() - INTERVAL '1 minute' WHERE subscription_id = $1`,
      [subscription.id],
    );
    await applyDueSubscriptionChanges(pool);

    const after = await row('subscriptions', subscription.id);
    expect(after.plan_id).toBe(newPlanId);
    expect(Number(after.amount)).toBe(900);
  });

  it('expires only ended subscriptions that do not auto-renew', async () => {
    const planId = await newPlan(500);
    const manual = (await newActiveSubscription(await newBusiness(), planId)).subscription;
    const auto = (await newActiveSubscription(await newBusiness(), planId)).subscription;
    await pool.query(
      `UPDATE subscriptions SET end_date = NOW() - INTERVAL '1 minute', auto_renew = (id = $2) WHERE id IN ($1, $2)`,
      [manual.id, auto.id],
    );

    await expireEndedSubscriptions(pool);

    expect((await row('subscriptions', manual.id)).status).toBe('EXPIRED');
    expect((await row('subscriptions', auto.id)).status).toBe('ACTIVE');
  });

  it('does not allocate more of a payment than it holds', async () => {
    const service = createInvoiceService(pool);
    const businessId = await newBusiness();
    const first = await newInvoice(businessId, 600);
    const second = await newInvoice(businessId, 600);
    const paymentId = await newPayment(businessId, 1000);

    await service.recordVerifiedPaymentLink(first.invoice.id, { paymentId }, actor);
    const partly = await service.recordVerifiedPaymentLink(second.invoice.id, { paymentId }, actor);

    expect(partly.invoice.paidAmount).toBe(400);
    expect(partly.invoice.balanceDue).toBe(200);
    const third = await newInvoice(businessId, 100);
    await expect(
      service.recordVerifiedPaymentLink(third.invoice.id, { paymentId }, actor),
    ).rejects.toMatchObject({ code: 'PAYMENT_FULLY_ALLOCATED' });
  });

  it('does not let draft credit notes together exceed the invoice', async () => {
    const service = createInvoiceService(pool);
    const { invoice } = await newInvoice(await newBusiness(), 100);
    const draft = () =>
      service.createCreditNote(
        createCreditNoteSchema.parse({
          invoiceId: invoice.id,
          reason: 'Adjustment',
          items: [{ description: 'Credit', quantity: 1, unitPrice: 80, taxRate: 0 }],
        }),
        actor,
      );
    const a = await draft();
    const b = await draft();

    await service.issueCreditNote(a.id, actor);
    await expect(service.issueCreditNote(b.id, actor)).rejects.toMatchObject({
      code: 'CREDIT_AMOUNT_EXCEEDS_INVOICE',
    });
  });

  it('refuses to email or remind about a draft invoice', async () => {
    const service = createInvoiceService(pool);
    const draft = await service.createInvoice(
      createInvoiceSchema.parse({
        businessId: await newBusiness(),
        items: [{ name: 'Fee', quantity: 1, unitPrice: 10, taxRate: 0 }],
      }),
      actor,
    );

    await expect(service.sendInvoiceEmail(draft.invoice.id, {}, actor)).rejects.toMatchObject({
      code: 'INVOICE_EMAIL_NOT_ALLOWED',
    });
    await expect(service.sendReminder(draft.invoice.id, {}, actor)).rejects.toMatchObject({
      code: 'REMINDER_NOT_ALLOWED',
    });
  });

  it('skips invoice numbers already in use after the sequence is lowered', async () => {
    const businessId = await newBusiness();
    const before = await newInvoice(businessId, 10);
    await pool.query(
      `UPDATE invoice_settings SET next_invoice_sequence = next_invoice_sequence - 1 WHERE id = 'default'`,
    );

    const after = await newInvoice(businessId, 10);

    expect(after.invoice.invoiceNumber).not.toBe(before.invoice.invoiceNumber);
  });
});
