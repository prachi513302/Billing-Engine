import { test, expect, type APIRequestContext, type Page, type Response } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';
const API_URL = 'http://localhost:4000/api/v1';
const LIST_URL = `${BASE_URL}/dashboard/admin/businesses`;

const ADMIN_EMAIL = "billsphere@gmail.com";
const ADMIN_PASSWORD = 'admin';

// One isolated business per run. Only this record is ever modified.
const RUN_ID = 1798528387
const BIZ = {
  name: `QA Biz ${RUN_ID}`,
  email: `qa.biz.${RUN_ID}@example.com`,
  phone: '+919876543210',
  password: `Qa!${RUN_ID}aZ`,
};

let bizId = '';
let adminToken = '';

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

async function apiLogin(request: APIRequestContext, email: string, password: string) {
  const res = await request.post(`${API_URL}/auth/login`, { data: { email, password } });
  expect(res.status(), `login API status for ${email}`).toBe(200);
  return (await res.json()).data.accessToken as string;
}

async function listViaApi(request: APIRequestContext, query = '') {
  const res = await request.get(`${API_URL}/admin/businesses${query}`, {
    headers: bearer(adminToken),
  });
  expect(res.status(), 'list API status').toBe(200);
  return (await res.json()).data;
}

async function login(page: Page, email: string, password: string) {
  await page.goto(`${BASE_URL}/login`);
  // The heading is typed out by client code, so full text means the form is hydrated.
  await expect(page.getByRole('heading', { name: 'Welcome to BillSphere' })).toHaveText(
    'Welcome to BillSphere',
    { timeout: 30_000 },
  );
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\//, { timeout: 30_000 });
}

/** Matches a response from the list endpoint whose query string satisfies `check`. */
function isList(res: Response, check: (q: URLSearchParams) => boolean = () => true) {
  const url = new URL(res.url());
  return /\/api\/(v1\/)?admin\/businesses$/.test(url.pathname) && check(url.searchParams);
}

/** Logs in and reaches the list by client-side navigation, which keeps the session. */
async function openList(page: Page) {
  await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  const loaded = page.waitForResponse((r) => isList(r), { timeout: 30_000 });
  await page
    .getByRole('navigation', { name: 'Admin sidebar navigation' })
    .getByRole('link', { name: 'Business Management' })
    .click();
  const response = await loaded;
  await expect(page.getByRole('heading', { name: 'Business Management', level: 2 })).toBeVisible({
    timeout: 30_000,
  });
  return response;
}

const rows = (page: Page) => page.locator('tbody tr');
const bizRow = (page: Page) => rows(page).filter({ hasText: BIZ.email });
const searchBox = (page: Page) => page.getByLabel('Search businesses by company name or email');
const statusSelect = (page: Page) => page.getByLabel('Filter by business status');

async function search(page: Page, term: string) {
  const done = page.waitForResponse((r) => isList(r, (q) => q.get('search') === term));
  await searchBox(page).fill(term);
  await done;
}

async function openDetails(page: Page) {
  await openList(page);
  await search(page, BIZ.email);
  await bizRow(page).getByRole('link', { name: 'View Details' }).click();
  await expect(page).toHaveURL(`${LIST_URL}/${bizId}`, { timeout: 30_000 });
  await expect(page.getByRole('heading', { name: BIZ.name, level: 2 })).toBeVisible({
    timeout: 30_000,
  });
}

test.describe('Business Management', () => {
  test.describe.configure({ timeout: 90_000 });

  test.beforeAll(async ({ request }) => {
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
      throw new Error('Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.');
    }
    const res = await request.post(`${API_URL}/auth/register/business`, {
      data: {
        businessName: BIZ.name,
        businessEmail: BIZ.email,
        phoneNumber: BIZ.phone,
        password: BIZ.password,
        confirmPassword: BIZ.password,
      },
    });
    // 409: a restarted worker finds the business this run already created.
    expect([200, 201, 409], `register status: ${await res.text()}`).toContain(res.status());

    adminToken = await apiLogin(request, ADMIN_EMAIL, ADMIN_PASSWORD);
    const data = await listViaApi(request, `?search=${encodeURIComponent(BIZ.email)}`);
    expect(data.businesses).toHaveLength(1);
    bizId = data.businesses[0].id;
  });

  // Never leave the test business suspended.
  test.afterAll(async ({ request }) => {
    if (!bizId) return;
    const token = await apiLogin(request, ADMIN_EMAIL, ADMIN_PASSWORD);
    const res = await request.get(`${API_URL}/admin/businesses/${bizId}`, {
      headers: bearer(token),
    });
    if ((await res.json()).data.business.status !== 'ACTIVE') {
      await request.patch(`${API_URL}/admin/businesses/${bizId}/status`, {
        headers: bearer(token),
        data: { status: 'ACTIVE' },
      });
    }
  });

  test('TC01: Business Management page loads successfully', async ({ page }) => {
    const response = await openList(page);
    expect(response.status()).toBe(200);
    await expect(page).toHaveURL(LIST_URL);

    const stats = page.getByRole('region', { name: 'Business Management Statistics' });
    for (const title of [
      'Total Businesses',
      'Active Businesses',
      'Inactive Businesses',
      'Suspended Businesses',
    ]) {
      await expect(stats.getByText(title, { exact: true })).toBeVisible();
    }
    await expect(page.locator('thead th')).toHaveText([
      'Business ID',
      'Company Name',
      'Email',
      'Phone',
      'Subscription',
      'Registration Date',
      'Status',
      'Actions',
    ]);
    const { data } = await response.json();
    await expect(rows(page)).toHaveCount(data.businesses.length);
  });

  test('TC02: View business details', async ({ page }) => {
    await openDetails(page);
    for (const heading of [
      'Business Profile',
      'Subscription Overview',
      'Business Activity',
      'Registration History',
    ]) {
      await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    }
    await expect(page.getByText(`ID: ${bizId}`)).toBeVisible();
    await expect(page.getByText(BIZ.email).first()).toBeVisible();
    await expect(page.getByText(BIZ.phone).first()).toBeVisible();
    await expect(page.getByText('Primary Account Owner')).toBeVisible();
    await expect(page.getByText('Business Registered').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Suspend Business' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Activate Business' })).toHaveCount(0);
  });

  test('TC03: New registration appears in the admin list', async ({ page }) => {
    await openList(page);
    await search(page, BIZ.name);
    await expect(rows(page)).toHaveCount(1);
    await expect(bizRow(page)).toContainText(BIZ.name);
    await expect(bizRow(page)).toContainText(BIZ.phone);
    await expect(bizRow(page)).toContainText('No plan');
    await expect(bizRow(page).getByRole('cell', { name: 'Active', exact: true })).toBeVisible();
  });

  test('TC04: Sort toggle and Reset Filters', async ({ page }) => {
    await openList(page);
    const reset = page.getByRole('button', { name: 'Reset Filters' });
    await expect(reset).toHaveCount(0);

    const ascending = page.waitForResponse((r) => isList(r, (q) => q.get('sortOrder') === 'asc'));
    await page.getByRole('button', { name: 'Date: Newest' }).click();
    const { data } = await (await ascending).json();
    const dates = data.businesses.map((b: { registrationDate: string }) => b.registrationDate);
    expect(dates).toEqual([...dates].sort());
    await expect(page.getByRole('button', { name: 'Date: Oldest' })).toBeVisible();

    await search(page, BIZ.email);
    await statusSelect(page).selectOption('ACTIVE');
    await reset.click();
    await expect(searchBox(page)).toHaveValue('');
    await expect(statusSelect(page)).toHaveValue('ALL');
    await expect(page.getByRole('button', { name: 'Date: Newest' })).toBeVisible();
    await expect(reset).toHaveCount(0);
  });

  test('TC05: Search businesses', async ({ page }) => {
    await openList(page);

    await search(page, BIZ.name.toLowerCase());
    await expect(rows(page)).toHaveCount(1);
    await expect(bizRow(page)).toBeVisible();

    await search(page, BIZ.email);
    await expect(rows(page)).toHaveCount(1);

    await search(page, `no-such-business-${RUN_ID}`);
    await expect(page.getByText('No businesses found')).toBeVisible();

    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(searchBox(page)).toHaveValue('');
    await expect(rows(page).first()).toBeVisible();
  });

  test('TC06: Filter by status and registration date', async ({ page }) => {
    await openList(page);

    for (const [value, label] of [
      ['ACTIVE', 'Active'],
      ['INACTIVE', 'Inactive'],
      ['SUSPENDED', 'Suspended'],
    ]) {
      const done = page.waitForResponse((r) => isList(r, (q) => q.get('status') === value));
      await statusSelect(page).selectOption(value);
      const { data } = await (await done).json();
      if (data.businesses.length === 0) {
        await expect(page.getByText('No businesses found')).toBeVisible();
      } else {
        await expect(rows(page)).toHaveCount(data.businesses.length);
        await expect(page.locator('tbody td:nth-child(7)')).toHaveText(
          Array(data.businesses.length).fill(label),
        );
      }
    }
    await statusSelect(page).selectOption('ALL');
    await search(page, BIZ.email);

    const start = page.getByLabel('Registration start date');
    const end = page.getByLabel('Registration end date');
    const day = (offset: number) =>
      new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

    await start.fill(day(-1));
    await end.fill(day(1));
    await expect(bizRow(page)).toBeVisible();

    await end.fill('');
    await start.fill('2000-01-01');
    await end.fill('2000-01-02');
    await expect(page.getByText('No businesses found')).toBeVisible();

    // Start date after end date is rejected by the API.
    const rejected = page.waitForResponse(
      (r) => isList(r, (q) => q.get('startDate') === '2000-01-05'),
    );
    await start.fill('2000-01-05');
    expect((await rejected).status()).toBe(422);
    await expect(page.getByRole('alert').filter({ hasText: 'Validation failed' })).toBeVisible({
      timeout: 30_000,
    });
  });

  test('TC07: Pagination', async ({ page, request }, testInfo) => {
    const real = (await listViaApi(request)).pagination.total;
    const mocked = real <= 10;
    testInfo.annotations.push({
      type: 'data',
      description: mocked ? `mocked list (only ${real} real records)` : `real records: ${real}`,
    });
    console.log(`TC07 uses ${mocked ? 'a mocked list' : 'real data'} (${real} businesses)`);

    if (mocked) {
      await page.route(/\/api\/(v1\/)?admin\/businesses\?/, async (route) => {
        const current = Number(new URL(route.request().url()).searchParams.get('page') ?? 1);
        const businesses = Array.from({ length: current === 1 ? 10 : 2 }, (_, i) => ({
          id: `00000000-0000-4000-8000-${String((current - 1) * 10 + i).padStart(12, '0')}`,
          companyName: `Mock ${(current - 1) * 10 + i + 1}`,
          email: `mock${i}@example.com`,
          phone: '+910000000000',
          businessType: 'OTHER',
          subscriptionPlan: null,
          subscriptionStatus: null,
          registrationDate: '2026-01-01T12:00:00.000Z',
          status: 'ACTIVE',
        }));
        const response = await route.fetch();
        const json = await response.json();
        json.data.businesses = businesses;
        json.data.pagination = { page: current, limit: 10, total: 12, totalPages: 2 };
        await route.fulfill({ response, json });
      });
    }

    await openList(page);
    const total = mocked ? 12 : real;
    const pages = Math.ceil(total / 10);
    const previous = page.getByRole('button', { name: 'Previous' });
    const next = page.getByRole('button', { name: 'Next' });
    const summary = page.getByText(/^Showing /);

    await expect(page.getByText(`Page 1 of ${pages}`)).toBeVisible();
    await expect(summary).toContainText(`Showing 1–10 of ${total.toLocaleString('en-IN')}`);
    await expect(previous).toBeDisabled();
    const firstPageIds = await page.locator('tbody td:first-child').allTextContents();

    await next.click();
    await expect(page.getByText(`Page 2 of ${pages}`)).toBeVisible();
    await expect(summary).toContainText(`Showing 11–${Math.min(20, total)} of`);
    await expect(previous).toBeEnabled();
    if (pages === 2) await expect(next).toBeDisabled();
    await expect(page.locator('tbody td:first-child').first()).not.toHaveText(firstPageIds[0]);

    await previous.click();
    await expect(page.getByText(`Page 1 of ${pages}`)).toBeVisible();
    await expect(page.locator('tbody td:first-child')).toHaveText(firstPageIds);
  });

  test('TC08: Suspension reason validation', async ({ page }) => {
    await openDetails(page);
    let patches = 0;
    page.on('request', (r) => {
      if (r.method() === 'PATCH') patches += 1;
    });

    await page.getByRole('button', { name: 'Suspend Business' }).click();
    const dialog = page.getByRole('dialog', { name: 'Suspend Business' });
    const reason = dialog.getByLabel(/Suspension Reason/);
    const confirm = dialog.getByRole('button', { name: 'Confirm Suspend' });
    const required = dialog.getByText(
      'Please enter a suspension reason (at least 3 characters).',
    );

    for (const value of ['', '   ', 'ab']) {
      await reason.fill(value);
      await confirm.click();
      await expect(required).toBeVisible();
    }
    expect(patches, 'no API call for an invalid reason').toBe(0);

    await reason.fill('x'.repeat(501));
    const response = page.waitForResponse((r) => r.request().method() === 'PATCH');
    await confirm.click();
    expect((await response).status()).toBe(422);
    await expect(dialog.getByRole('alert')).toContainText('Validation failed');

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Suspend Business' })).toBeVisible();
  });

  test('TC09: Suspend and activate the test business', async ({ page, request }) => {
    const ownerToken = await apiLogin(request, BIZ.email, BIZ.password);
    const invitations = () =>
      request.get(`${API_URL}/auth/businesses/${bizId}/invitations`, {
        headers: bearer(ownerToken),
      });
    expect((await invitations()).status(), 'owner access before suspension').toBe(200);

    await openDetails(page);
    const reasonText = `QA suspension ${RUN_ID}`;
    await page.getByRole('button', { name: 'Suspend Business' }).click();
    await page.getByLabel(/Suspension Reason/).fill(reasonText);
    await page.getByRole('button', { name: 'Confirm Suspend' }).click();

    await expect(page.getByRole('status')).toContainText('Business has been suspended');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Activate Business' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Suspend Business' })).toHaveCount(0);
    await expect(page.getByText(`Reason: ${reasonText}`)).toBeVisible();

    const blocked = await invitations();
    expect(blocked.status(), 'owner access while suspended').toBe(403);
    expect((await blocked.json()).code).toBe('BUSINESS_SUSPENDED');

    await page.getByRole('button', { name: 'Activate Business' }).click();
    await page.getByRole('button', { name: 'Confirm Activate' }).click();
    await expect(page.getByRole('status')).toContainText('Business has been activated');
    await expect(page.getByRole('button', { name: 'Suspend Business' })).toBeVisible();
    await expect(page.getByText('Business Activated').first()).toBeVisible();
    expect((await invitations()).status(), 'owner access after activation').toBe(200);
  });

  test('TC10: Unauthorized users cannot access Business Management', async ({ page, request }) => {
    for (const url of [LIST_URL, `${LIST_URL}/${bizId}`]) {
      await page.goto(url);
      await expect(page).toHaveURL(`${BASE_URL}/login`, { timeout: 30_000 });
    }

    const statusUrl = `${API_URL}/admin/businesses/${bizId}/status`;
    const data = { status: 'SUSPENDED', reason: 'unauthorized attempt' };
    expect((await request.get(`${API_URL}/admin/businesses`)).status()).toBe(401);
    expect((await request.patch(statusUrl, { data })).status()).toBe(401);

    const headers = bearer(await apiLogin(request, BIZ.email, BIZ.password));
    expect((await request.get(`${API_URL}/admin/businesses`, { headers })).status()).toBe(403);
    expect((await request.patch(statusUrl, { headers, data })).status()).toBe(403);

    await login(page, BIZ.email, BIZ.password);
    await page.goto(LIST_URL);
    await expect(page).toHaveURL(`${BASE_URL}/dashboard/business`, { timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Business Management' })).toHaveCount(0);

    const current = await listViaApi(request, `?search=${encodeURIComponent(BIZ.email)}`);
    expect(current.businesses[0].status, 'status unchanged').toBe('ACTIVE');
  });
});
