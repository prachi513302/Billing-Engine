import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test, expect, type APIRequestContext, type Page, type Response } from '@playwright/test';

/**
 * Invoice Management (Super Admin). Run with --workers=1.
 *
 * Safety:
 * - Everything is created against one test business on the reserved example.com domain.
 * - The send-email, resend and reminder endpoints are never called.
 *   Issuing a draft (TC09) does trigger the app's "invoice generated" notification
 *   to that example.com address.
 * - No payment is ever created or linked successfully.
 * - Drafts can be deleted; issued invoices can only be cancelled, so they stay.
 */
const BASE_URL = 'http://localhost:3000';
const API_URL = 'http://localhost:4000/api/v1';
const LIST_URL = `${BASE_URL}/dashboard/admin/invoices`;

const ADMIN_EMAIL = "billsphere@gmail.com";
const ADMIN_PASSWORD = "admin";

const RUN_ID = 1798528387
const BIZ = {
  name: `QA Invoice Biz ${RUN_ID}`,
  email: `qa.invoice.${RUN_ID}@example.com`,
  password: `Qa!${RUN_ID}aZ`,
};

// Line 1: 2 x 500 - 100 discount, 18% tax. Line 2: 3 x 199.99, 5% tax.
const ITEMS = [
  { name: 'QA Platform Fee', quantity: 2, unitPrice: 500, discountAmount: 100, taxRate: 18 },
  { name: 'QA Add-on', quantity: 3, unitPrice: 199.99, discountAmount: 0, taxRate: 5 },
];
// subtotal 1000 + 599.97; tax 162 + 30.00; total = 1599.97 - 100 + 192
const TOTALS = {
  subtotal: 1599.97,
  discountAmount: 100,
  taxableAmount: 1499.97,
  taxAmount: 192,
  totalAmount: 1691.97,
};
const NUMBER_FORMAT = /^[A-Z0-9-]+-\d{4}-\d{5}$/;

const money = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(n);

let bizId = '';
let token = '';
let invoiceId = '';
let invoiceNumber = '';

const auth = () => ({ Authorization: `Bearer ${token}` });

async function apiLogin(request: APIRequestContext, email: string, password: string) {
  const res = await request.post(`${API_URL}/auth/login`, { data: { email, password } });
  expect(res.status(), `login API status for ${email}`).toBe(200);
  return (await res.json()).data.accessToken as string;
}

async function apiData(request: APIRequestContext, path: string) {
  const res = await request.get(`${API_URL}/admin/invoices${path}`, { headers: auth() });
  expect(res.status(), `GET /admin/invoices${path}`).toBe(200);
  return (await res.json()).data;
}

function postInvoice(request: APIRequestContext, extra: Record<string, unknown> = {}) {
  return request.post(`${API_URL}/admin/invoices`, {
    headers: auth(),
    data: { businessId: bizId, taxType: 'CGST_SGST', items: ITEMS, ...extra },
  });
}

async function createInvoice(request: APIRequestContext, extra: Record<string, unknown> = {}) {
  const res = await postInvoice(request, extra);
  expect(res.status(), `create invoice: ${await res.text()}`).toBe(201);
  return (await res.json()).data;
}

const ownInvoices = async (request: APIRequestContext) =>
  (await apiData(request, `?businessId=${bizId}&limit=100&sortOrder=asc`)).invoices as Array<{
    id: string;
    invoiceNumber: string;
    status: string;
  }>;

async function login(page: Page) {
  await page.goto(`${BASE_URL}/login`);
  // The heading is typed out by client code, so full text means the form is hydrated.
  await expect(page.getByRole('heading', { name: 'Welcome to BillSphere' })).toHaveText(
    'Welcome to BillSphere',
    { timeout: 30_000 },
  );
  await page.locator('#login-email').fill(ADMIN_EMAIL);
  await page.locator('#login-password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\//, { timeout: 30_000 });
}

/** Matches a response from the invoice list endpoint whose query satisfies `check`. */
function isList(res: Response, check: (q: URLSearchParams) => boolean = () => true) {
  const url = new URL(res.url());
  return /\/api\/(v1\/)?admin\/invoices$/.test(url.pathname) && check(url.searchParams);
}

async function openList(page: Page) {
  await login(page);
  const loaded = page.waitForResponse((r) => isList(r), { timeout: 30_000 });
  await page
    .getByRole('navigation', { name: 'Admin sidebar navigation' })
    .getByRole('link', { name: 'Invoice Management' })
    .click();
  const response = await loaded;
  await expect(page.getByRole('heading', { name: 'Invoice Management', level: 2 })).toBeVisible({
    timeout: 30_000,
  });
  return response;
}

const table = (page: Page) =>
  page
    .getByRole('table')
    .filter({ has: page.getByRole('columnheader', { name: 'Invoice Number' }) });
const rows = (page: Page) => table(page).locator('tbody tr');
const searchBox = (page: Page) => page.getByPlaceholder('Search by invoice number or business name...');

/** Runs `act` and waits for the list request carrying `key=value`. */
async function applyFilter(page: Page, key: string, value: string, act: () => Promise<unknown>) {
  const done = page.waitForResponse((r) => isList(r, (q) => q.get(key) === value));
  await act();
  expect((await done).status()).toBe(200);
}

const search = (page: Page, term: string) =>
  applyFilter(page, 'search', term, () => searchBox(page).fill(term));

async function openDetails(page: Page) {
  await openList(page);
  await search(page, invoiceNumber);
  await expect(rows(page)).toHaveCount(1);
  await rows(page).getByTitle('View Details').click();
  await expect(page).toHaveURL(`${LIST_URL}/${invoiceId}`, { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: invoiceNumber, level: 2 })).toBeVisible({
    timeout: 30_000,
  });
}

/** Value shown next to `label` inside the details card titled `card`. */
const field = (page: Page, card: string, label: string) =>
  page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: card }) })
    .getByText(label, { exact: true })
    .locator('xpath=following-sibling::span');

/** Title row of the details page: invoice number and status badge. */
const header = (page: Page) =>
  page.getByRole('heading', { name: invoiceNumber, level: 2 }).locator('xpath=..');

/** A control in the create dialog; its labels are not linked with htmlFor. */
const control = (page: Page, label: string, tag: 'input' | 'select') =>
  page.getByRole('dialog').locator(`label:text-is("${label}") + ${tag}`);

async function openCreateDialog(page: Page) {
  await openList(page);
  await page.getByRole('button', { name: 'Generate Invoice', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Generate Platform Invoice' });
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe('Invoice Management', () => {
  test.describe.configure({ timeout: 90_000 });

  test.beforeAll(async ({ request }) => {
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
      throw new Error('Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.');
    }
    const registered = await request.post(`${API_URL}/auth/register/business`, {
      data: {
        businessName: BIZ.name,
        businessEmail: BIZ.email,
        phoneNumber: '+919876543210',
        password: BIZ.password,
        confirmPassword: BIZ.password,
      },
    });
    // 409: a restarted worker finds the business this run already created.
    expect([201, 409]).toContain(registered.status());

    token = await apiLogin(request, ADMIN_EMAIL, ADMIN_PASSWORD);
    const found = await request.get(
      `${API_URL}/admin/businesses?search=${encodeURIComponent(BIZ.email)}`,
      { headers: auth() },
    );
    bizId = (await found.json()).data.businesses[0].id;

    if ((await ownInvoices(request)).length === 0) await createInvoice(request);
    const [primary] = await ownInvoices(request);
    invoiceId = primary.id;
    invoiceNumber = primary.invoiceNumber;
  });

  // Delete extra drafts and cancel anything issued, so test data does not count as money owed.
  test.afterAll(async ({ request }) => {
    if (!bizId) return;
    token = await apiLogin(request, ADMIN_EMAIL, ADMIN_PASSWORD);
    for (const invoice of await ownInvoices(request)) {
      const url = `${API_URL}/admin/invoices/${invoice.id}`;
      if (invoice.status === 'DRAFT') {
        if (invoice.id !== invoiceId) await request.delete(url, { headers: auth() });
      } else if (invoice.status !== 'CANCELLED' && invoice.status !== 'PAID') {
        await request.post(`${url}/cancel`, {
          headers: auth(),
          data: { reason: 'Automated QA cleanup' },
        });
      }
    }
  });

  test('TC01: Invoice Management page loads successfully', async ({ page }) => {
    const response = await openList(page);
    expect(response.status()).toBe(200);
    await expect(page).toHaveURL(LIST_URL);

    for (const title of [
      'Total Invoices',
      'Total Invoice Amount',
      'Paid Amount',
      'Unpaid Amount',
      'Overdue Amount',
      'Draft Invoices',
      'Partially Paid Invoices',
      'Cancelled Invoices',
    ]) {
      await expect(page.getByText(title, { exact: true }).first()).toBeVisible();
    }
    await expect(table(page).getByRole('columnheader')).toHaveText([
      'Invoice Number',
      'Business',
      'Invoice Date',
      'Due Date',
      'Subtotal',
      'Tax',
      'Total',
      'Paid',
      'Balance Due',
      'Status',
      'Actions',
    ]);
    const { data } = await response.json();
    await expect(rows(page)).toHaveCount(data.invoices.length);
    await expect(page.getByRole('button', { name: 'Generate Invoice', exact: true })).toBeVisible();
  });

  test('TC02: Invoice details can be viewed', async ({ page }) => {
    expect(invoiceNumber).toMatch(NUMBER_FORMAT);
    await openDetails(page);

    await expect(header(page)).toContainText('Draft');
    await expect(field(page, 'Invoice Information', 'Invoice Number')).toHaveText(invoiceNumber);
    await expect(field(page, 'Invoice Information', 'Currency')).toHaveText('INR');
    await expect(field(page, 'Business Information', 'Business Name')).toHaveText(BIZ.name);
    await expect(field(page, 'Business Information', 'Email')).toHaveText(BIZ.email);
    await expect(field(page, 'Financial Summary', 'Grand Total')).toHaveText(
      money(TOTALS.totalAmount),
    );
    await expect(page.locator('tbody tr')).toHaveCount(ITEMS.length);
    for (const item of ITEMS) {
      const row = page.locator('tbody tr').filter({ hasText: item.name });
      await expect(row.locator('td').nth(1)).toHaveText(String(item.quantity));
      await expect(row.locator('td').nth(2)).toHaveText(money(item.unitPrice));
    }
    await expect(page.getByText('No payments linked to this invoice yet.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Invoice Timeline' })).toBeVisible();
  });

  test('TC05: Invoice search', async ({ page }) => {
    await openList(page);
    for (const term of [invoiceNumber, BIZ.name.toLowerCase(), BIZ.email]) {
      await search(page, term);
      await expect(rows(page)).toHaveCount(1);
      await expect(rows(page)).toContainText(invoiceNumber);
    }
    await search(page, `no-such-invoice-${RUN_ID}`);
    await expect(page.getByText('No invoices found')).toBeVisible();

    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(searchBox(page)).toHaveValue('');
    await expect(rows(page).first()).toBeVisible();
  });

  test('TC06: Invoice filters', async ({ page, request }) => {
    const { invoice } = await apiData(request, `/${invoiceId}`);
    const invoiceDay = invoice.invoiceDate.slice(0, 10);
    await openList(page);
    await search(page, BIZ.name); // Limits every result to this run's single invoice.

    const status = page.getByLabel('Filter by invoice status');
    await applyFilter(page, 'status', 'DRAFT', () => status.selectOption('DRAFT'));
    await expect(rows(page)).toHaveCount(1);
    await applyFilter(page, 'status', 'PAID', () => status.selectOption('PAID'));
    await expect(page.getByText('No invoices found')).toBeVisible();
    await status.selectOption('ALL');

    // "Unpaid" payment state excludes drafts.
    const payment = page.getByLabel('Filter by payment status');
    await applyFilter(page, 'paymentStatus', 'UNPAID', () => payment.selectOption('UNPAID'));
    await expect(page.getByText('No invoices found')).toBeVisible();
    await payment.selectOption('ALL');

    const min = page.getByPlaceholder('Min', { exact: true });
    const max = page.getByPlaceholder('Max', { exact: true });
    await applyFilter(page, 'minAmount', '1691', () => min.fill('1691'));
    await applyFilter(page, 'maxAmount', '1692', () => max.fill('1692'));
    await expect(rows(page)).toHaveCount(1);
    await max.fill('');
    await applyFilter(page, 'minAmount', '2000', () => min.fill('2000'));
    await expect(page.getByText('No invoices found')).toBeVisible();
    await min.fill('');

    const from = page.getByLabel('Invoice date from');
    const to = page.getByLabel('Invoice date to');
    await applyFilter(page, 'startDate', invoiceDay, () => from.fill(invoiceDay));
    await applyFilter(page, 'endDate', invoiceDay, () => to.fill(invoiceDay));
    await expect(rows(page)).toHaveCount(1);
    await from.fill('2000-01-01');
    await applyFilter(page, 'endDate', '2000-01-02', () => to.fill('2000-01-02'));
    await expect(page.getByText('No invoices found')).toBeVisible();

    await page.getByRole('button', { name: 'Clear Filters' }).click();
    await expect(searchBox(page)).toHaveValue('');
    await expect(from).toHaveValue('');
    await expect(rows(page).first()).toBeVisible();
  });

  test('TC07: Required field validations', async ({ page, request }) => {
    const dialog = await openCreateDialog(page);
    let posts = 0;
    page.on('request', (r) => {
      if (r.method() === 'POST' && /\/admin\/invoices$/.test(r.url())) posts += 1;
    });
    const save = dialog.getByRole('button', { name: 'Save as Draft' });

    await save.click();
    await expect(dialog.getByRole('alert')).toHaveText('Please select a business.');

    await control(page, 'Business *', 'select').selectOption(bizId);
    await dialog.getByPlaceholder('Item name *').fill('   ');
    await save.click();
    await expect(dialog.getByRole('alert')).toHaveText('Every invoice item must have a name.');

    // Number limits are enforced by the browser, which blocks the submit.
    await dialog.getByPlaceholder('Item name *').fill('QA item');
    for (const [placeholder, bad, good] of [
      ['Qty', '0', '1'],
      ['Price', '-1', '10'],
      ['Tax%', '101', '18'],
    ]) {
      const input = dialog.getByPlaceholder(placeholder);
      await input.fill(bad);
      await save.click();
      expect(
        await input.evaluate((el: HTMLInputElement) => el.validity.valid),
        `${placeholder} = ${bad} is invalid`,
      ).toBe(false);
      await input.fill(good);
    }
    expect(posts, 'no create request').toBe(0);

    // The API enforces the same rules on its own.
    const item = ITEMS[0];
    for (const [label, body] of Object.entries({
      'no business': { businessId: undefined },
      'no items': { items: [] },
      'blank name': { items: [{ ...item, name: '' }] },
      'zero quantity': { items: [{ ...item, quantity: 0 }] },
      'negative price': { items: [{ ...item, unitPrice: -1 }] },
      'negative discount': { items: [{ ...item, discountAmount: -1 }] },
      'tax above 100': { items: [{ ...item, taxRate: 101 }] },
    })) {
      expect((await postInvoice(request, body)).status(), label).toBe(422);
    }
    expect(await ownInvoices(request)).toHaveLength(1);
  });

  test('TC08: Subtotal, tax, discount and grand total calculations', async ({ page, request }) => {
    const created: string[] = [];
    try {
      const dialog = await openCreateDialog(page);
      await control(page, 'Business *', 'select').selectOption(bizId);
      await dialog.getByRole('button', { name: 'Add Item' }).click();
      for (const [i, item] of ITEMS.entries()) {
        await dialog.getByPlaceholder('Item name *').nth(i).fill(item.name);
        await dialog.getByPlaceholder('Qty').nth(i).fill(String(item.quantity));
        await dialog.getByPlaceholder('Price').nth(i).fill(String(item.unitPrice));
        await dialog.getByPlaceholder('Disc').nth(i).fill(String(item.discountAmount));
        await dialog.getByPlaceholder('Tax%').nth(i).fill(String(item.taxRate));
      }

      // The preview shown before saving.
      const preview = (label: string) =>
        dialog.getByText(label, { exact: true }).locator('xpath=following-sibling::p');
      await expect(preview('Subtotal')).toHaveText(money(TOTALS.subtotal));
      await expect(preview('Discount')).toHaveText(`- ${money(TOTALS.discountAmount)}`);
      await expect(preview('Est. Tax')).toHaveText(money(TOTALS.taxAmount));
      await expect(preview('Est. Grand Total')).toHaveText(money(TOTALS.totalAmount));

      // The server's own calculation must agree.
      const saved = page.waitForResponse(
        (r) => r.request().method() === 'POST' && /\/admin\/invoices$/.test(r.url()),
      );
      await dialog.getByRole('button', { name: 'Save as Draft' }).click();
      const response = await saved;
      expect(response.status()).toBe(201);
      const fromUi = (await response.json()).data;
      created.push(fromUi.invoice.id);
      expect(fromUi.invoice).toMatchObject({
        ...TOTALS,
        status: 'DRAFT',
        cgstAmount: 96,
        sgstAmount: 96,
        igstAmount: 0,
        balanceDue: TOTALS.totalAmount,
      });
      expect(
        fromUi.items.map((i: { totalAmount: number }) => i.totalAmount),
      ).toEqual([1062, 629.97]);

      // Invoice-level discount reduces the tax in proportion.
      const discounted = await createInvoice(request, { invoiceDiscountAmount: 150 });
      created.push(discounted.invoice.id);
      expect(discounted.invoice).toMatchObject({
        subtotal: 1599.97,
        discountAmount: 250,
        taxableAmount: 1349.97,
        taxAmount: 172.8,
        cgstAmount: 86.4,
        sgstAmount: 86.4,
        totalAmount: 1522.77,
      });

      const interState = await createInvoice(request, { taxType: 'IGST' });
      created.push(interState.invoice.id);
      expect(interState.invoice).toMatchObject({
        ...TOTALS,
        igstAmount: 192,
        cgstAmount: 0,
        sgstAmount: 0,
      });

      const untaxed = await createInvoice(request, { taxType: 'NONE' });
      created.push(untaxed.invoice.id);
      expect(untaxed.invoice).toMatchObject({ taxAmount: 0, totalAmount: 1499.97 });

      // A line discount can never exceed the line amount.
      const capped = await createInvoice(request, {
        items: [{ name: 'Capped', quantity: 1, unitPrice: 50, discountAmount: 80, taxRate: 18 }],
      });
      created.push(capped.invoice.id);
      expect(capped.invoice).toMatchObject({ discountAmount: 50, taxAmount: 0, totalAmount: 0 });
    } finally {
      for (const id of created) {
        await request.delete(`${API_URL}/admin/invoices/${id}`, { headers: auth() });
      }
    }
  });

  test('TC09: Invoice status and payment status', async ({ page, request }) => {
    const url = `${API_URL}/admin/invoices/${invoiceId}`;
    const linkPayment = () =>
      request.post(`${url}/payments`, { headers: auth(), data: { paymentId: randomUUID() } });

    // Draft: no payment can be linked.
    const onDraft = await linkPayment();
    expect(onDraft.status()).toBe(400);
    expect((await onDraft.json()).code).toBe('INVOICE_PAYMENT_NOT_ALLOWED');

    // Draft -> Unpaid.
    await openDetails(page);
    await page.getByRole('button', { name: 'Issue Invoice' }).click();
    await expect(page.getByRole('status')).toContainText('finalized and issued');
    await expect(header(page)).toContainText('Unpaid');
    await expect(field(page, 'Financial Summary', 'Paid Amount')).toHaveText(money(0));
    await expect(field(page, 'Financial Summary', 'Balance Due')).toHaveText(
      money(TOTALS.totalAmount),
    );

    // Issued invoices are locked.
    const edit = await request.patch(url, { headers: auth(), data: { notes: 'change' } });
    expect((await edit.json()).code).toBe('INVOICE_NOT_EDITABLE');
    const removal = await request.delete(url, { headers: auth() });
    expect((await removal.json()).code).toBe('ONLY_DRAFT_DELETABLE');

    // A payment that does not exist is refused, and nothing changes.
    await page.getByRole('button', { name: 'Link Payment' }).click();
    await page.getByPlaceholder('SUCCESS payment ID from Payments module').fill(randomUUID());
    await page.getByRole('button', { name: 'Record Verified Payment' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Payment record not found' })).toBeVisible();

    // Unpaid -> Cancelled.
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('textarea').fill('ab');
    await dialog.getByRole('button', { name: 'Confirm Cancel' }).click();
    await expect(dialog.getByText('at least 3 characters')).toBeVisible();
    await dialog.locator('textarea').fill(`QA cancellation ${RUN_ID}`);
    await dialog.getByRole('button', { name: 'Confirm Cancel' }).click();
    await expect(header(page)).toContainText('Cancelled');
    await expect(field(page, 'Financial Summary', 'Balance Due')).toHaveText(money(0));
    await expect(page.getByRole('button', { name: 'Link Payment' })).toHaveCount(0);
    expect((await linkPayment()).status()).toBe(400);

    // A past due date shows as Overdue. Issued on creation, which sends no notification.
    const late = await createInvoice(request, {
      issueImmediately: true,
      invoiceDate: '2020-01-01',
      dueDate: '2020-01-16',
    });
    expect(late.invoice.status).toBe('UNPAID');
    expect(late.invoice.effectiveStatus).toBe('OVERDUE');
    expect(late.invoice.paidAmount).toBe(0);
    const overdue = await apiData(request, `/overdue?businessId=${bizId}`);
    expect(overdue.invoices.map((i: { id: string }) => i.id)).toEqual([late.invoice.id]);
  });

  test('TC10: Invoice PDF download', async ({ page, playwright }) => {
    const anonymous = await playwright.request.newContext();
    expect((await anonymous.get(`${API_URL}/admin/invoices/${invoiceId}/pdf`)).status()).toBe(401);
    await anonymous.dispose();

    await openDetails(page);
    const served = page.waitForResponse((r) => r.url().endsWith(`/${invoiceId}/pdf`) && r.request().method() === 'GET');
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download PDF' }).click();

    const response = await served;
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/pdf');
    expect(response.headers()['content-disposition']).toContain(`${invoiceNumber}.pdf`);

    const file = await download;
    const bytes = await readFile(await file.path());
    expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect(bytes.subarray(-1024).toString()).toContain('%%EOF');
    expect(bytes.length).toBeGreaterThan(1000);
    // The saved file should carry the invoice number, as the server names it.
    expect.soft(file.suggestedFilename()).toBe(`${invoiceNumber}.pdf`);
  });
});
