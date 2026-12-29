import { test, expect, type APIRequestContext, type Page, type Response } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';
const API_URL = 'http://localhost:4000/api/v1';
const LIST_URL = `${BASE_URL}/dashboard/admin/plans`;

const ADMIN_EMAIL = "billsphere@gmail.com";
const ADMIN_PASSWORD = "admin";

// One isolated, INACTIVE plan per run. Active plans are publicly visible, so it stays inactive.
const RUN_ID = 1798528387
const PLAN = {
  name: `qa-plan-${RUN_ID}`,
  displayName: `QA Test Plan ${RUN_ID}`,
};

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);
const limit = (n: number | null, suffix = '') =>
  n === null ? 'Unlimited' : `${n.toLocaleString('en-IN')}${suffix}`;

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

async function apiLogin(request: APIRequestContext, email: string, password: string) {
  const res = await request.post(`${API_URL}/auth/login`, { data: { email, password } });
  expect(res.status(), `login API status for ${email}`).toBe(200);
  return (await res.json()).data.accessToken as string;
}

async function apiGet(request: APIRequestContext, path: string) {
  const token = await apiLogin(request, ADMIN_EMAIL, ADMIN_PASSWORD);
  const res = await request.get(`${API_URL}/admin/plans${path}`, { headers: bearer(token) });
  expect(res.status(), `GET /admin/plans${path}`).toBe(200);
  return (await res.json()).data;
}

/** The plan created by TC03. */
async function testPlan(request: APIRequestContext) {
  const { plans } = await apiGet(request, `?search=${encodeURIComponent(PLAN.name)}`);
  expect(plans, 'plan from TC03 must exist').toHaveLength(1);
  return plans[0];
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

/** Matches a response from the plan list endpoint whose query string satisfies `check`. */
function isList(res: Response, check: (q: URLSearchParams) => boolean = () => true) {
  const url = new URL(res.url());
  return /\/api\/(v1\/)?admin\/plans$/.test(url.pathname) && check(url.searchParams);
}

/** Logs in as admin and reaches the list by client-side navigation, which keeps the session. */
async function openList(page: Page) {
  await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  const loaded = page.waitForResponse((r) => isList(r), { timeout: 30_000 });
  await page
    .getByRole('navigation', { name: 'Admin sidebar navigation' })
    .getByRole('link', { name: 'Plan Management' })
    .click();
  const response = await loaded;
  await expect(page.getByRole('heading', { name: 'Plan Management', level: 2 })).toBeVisible({
    timeout: 30_000,
  });
  return response;
}

// The pricing cards can add a second table, so scope to the plan list.
const table = (page: Page) =>
  page.getByRole('table').filter({ has: page.getByRole('columnheader', { name: 'Plan ID' }) });
const rows = (page: Page) => table(page).locator('tbody tr');
const searchBox = (page: Page) => page.getByLabel('Search plans by name');

async function search(page: Page, term: string) {
  const done = page.waitForResponse((r) => isList(r, (q) => q.get('search') === term));
  await searchBox(page).fill(term);
  return (await (await done).json()).data;
}

async function openCreateForm(page: Page) {
  await openList(page);
  await page.getByRole('link', { name: 'Create Plan' }).first().click();
  await expect(page.getByRole('heading', { name: 'Create New Plan' })).toBeVisible({
    timeout: 30_000,
  });
}

/** Opens the test plan from the list using the row action with the given title. */
async function openFromRow(page: Page, action: 'View details' | 'Edit plan') {
  await openList(page);
  await search(page, PLAN.name);
  await expect(rows(page)).toHaveCount(1);
  await rows(page).getByTitle(action).click();
}

const detail = (page: Page, label: string) =>
  page.locator('dt', { hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::dd');
const usage = (page: Page, label: string) =>
  page.getByText(label, { exact: true }).locator('xpath=following-sibling::p');

/** Fills every required field with valid values. */
async function fillValidPlan(page: Page) {
  await page.locator('#plan-name').fill(PLAN.name);
  await page.locator('#plan-display-name').fill(PLAN.displayName);
  await page.locator('#plan-monthly').fill('1234');
  await page.locator('#plan-annual').fill('12340');
  await page.locator('#plan-trial').fill('14');
  await page.locator('#limit-users').fill('5');
  await page.locator('#limit-clients').fill('50');
  await page.locator('#limit-invoices').fill('100');
  await page.locator('#plan-status').selectOption('INACTIVE');
}

function countCreates(page: Page) {
  const counter = { posts: 0 };
  page.on('request', (r) => {
    if (r.method() === 'POST' && /\/admin\/plans$/.test(r.url())) counter.posts += 1;
  });
  return counter;
}

const submit = (page: Page) => page.getByRole('button', { name: 'Create Plan', exact: true });

test.describe('Plan Management', () => {
  test.describe.configure({ timeout: 90_000 });

  test.beforeAll(() => {
    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
      throw new Error('Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD.');
    }
  });

  test('TC01: Plan Management page loads successfully', async ({ page }) => {
    const response = await openList(page);
    expect(response.status()).toBe(200);
    await expect(page).toHaveURL(LIST_URL);

    const stats = page.getByRole('region', { name: 'Plan Management Statistics' });
    for (const title of [
      'Total Plans',
      'Active Plans',
      'Inactive Plans',
      'Subscribed Businesses',
      'Most Popular Plan',
    ]) {
      await expect(stats.getByText(title, { exact: true })).toBeVisible();
    }
    const { data } = await response.json();
    if (data.plans.length === 0) {
      await expect(page.getByText(/Create your first subscription plan/)).toBeVisible();
    } else {
      await expect(rows(page)).toHaveCount(data.plans.length);
      await expect(table(page).getByRole('columnheader')).toHaveText([
        'Plan ID',
        'Plan Name',
        'Category',
        'Monthly Price',
        'Annual Price',
        'Billing Cycles',
        'Max Users',
        'Max Clients',
        'Max Invoices',
        'Subscribers',
        'Status',
        'Actions',
      ]);
    }
  });

  test('TC02: Existing plan details can be viewed', async ({ page, request }) => {
    const { plans } = await apiGet(request, '?limit=100');
    const plan = plans.find((p: { name: string }) => !p.name.startsWith('qa-plan-'));
    test.skip(!plan, 'There is no pre-existing plan to view.');
    const { businesses } = await apiGet(request, `/${plan.id}/businesses`);
    console.log(`TC02 views "${plan.displayName}" (${businesses.length} subscriptions)`);

    await openList(page);
    await search(page, plan.name);
    await rows(page)
      .filter({ has: page.getByText(plan.displayName, { exact: true }) })
      .first()
      .getByTitle('View details')
      .click();
    await expect(page).toHaveURL(`${LIST_URL}/${plan.id}`, { timeout: 30_000 });
    await expect(
      page.getByRole('heading', { name: plan.displayName, level: 2, exact: true }),
    ).toBeVisible({ timeout: 30_000 });

    await expect(detail(page, 'Internal Name')).toHaveText(plan.name);
    await expect(detail(page, 'Monthly Price')).toHaveText(
      plan.allowMonthly ? inr(plan.monthlyPrice) : 'Disabled',
    );
    await expect(detail(page, 'Annual Price')).toHaveText(
      plan.allowAnnual ? inr(plan.annualPrice) : 'Disabled',
    );
    await expect(detail(page, 'Trial Period')).toHaveText(
      plan.trialDays > 0 ? `${plan.trialDays} days` : 'No trial',
    );
    await expect(usage(page, 'Maximum Users')).toHaveText(limit(plan.maxUsers));
    await expect(usage(page, 'Maximum Clients')).toHaveText(limit(plan.maxClients));
    await expect(usage(page, 'Maximum Invoices')).toHaveText(limit(plan.maxInvoices, '/month'));
    expect(Object.keys(plan.features)).toHaveLength(25);
    await expect(page.getByRole('heading', { name: 'Configured Features' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Subscribed Businesses' })).toBeVisible();
    if (businesses.length === 0) {
      await expect(page.getByText('No businesses subscribed yet')).toBeVisible();
    } else {
      await expect(page.locator('tbody tr')).toHaveCount(businesses.length);
    }
  });

  test('TC03: A new subscription plan can be created', async ({ page, request }) => {
    await openCreateForm(page);
    await fillValidPlan(page);
    await page.locator('#plan-category').selectOption('CONSULTING');
    await page.locator('#plan-description').fill('Automated QA plan. Safe to ignore.');

    const created = page.waitForResponse(
      (r) => r.request().method() === 'POST' && /\/admin\/plans$/.test(r.url()),
    );
    await submit(page).click();
    const response = await created;
    expect(response.status()).toBe(201);
    const { plan } = (await response.json()).data;

    await expect(page).toHaveURL(`${LIST_URL}/${plan.id}`, { timeout: 30_000 });
    await expect(page.getByRole('heading', { name: PLAN.displayName, level: 2 })).toBeVisible({
      timeout: 30_000,
    });
    await expect(detail(page, 'Internal Name')).toHaveText(PLAN.name);
    await expect(detail(page, 'Business Category')).toHaveText('Consulting');
    await expect(detail(page, 'Monthly Price')).toHaveText(inr(1234));
    await expect(detail(page, 'Annual Price')).toHaveText(inr(12340));
    await expect(detail(page, 'Trial Period')).toHaveText('14 days');
    await expect(usage(page, 'Maximum Users')).toHaveText('5');
    await expect(usage(page, 'Maximum Storage')).toHaveText('Unlimited');

    const saved = await testPlan(request);
    expect(saved.status).toBe('INACTIVE');

    // A second plan with the same name is rejected.
    const token = await apiLogin(request, ADMIN_EMAIL, ADMIN_PASSWORD);
    const duplicate = await request.post(`${API_URL}/admin/plans`, {
      headers: bearer(token),
      data: {
        name: PLAN.name.toUpperCase(),
        displayName: 'Duplicate',
        monthlyPrice: 1,
        annualPrice: 1,
        status: 'INACTIVE',
      },
    });
    expect(duplicate.status()).toBe(409);
  });

  test('TC04: Existing plan details can be edited', async ({ page, request }) => {
    const before = await testPlan(request);
    await openFromRow(page, 'Edit plan');
    await expect(page.getByRole('heading', { name: `Edit Plan: ${PLAN.displayName}` })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.locator('#plan-name')).toHaveValue(PLAN.name);
    await expect(page.locator('#plan-status')).toHaveValue('INACTIVE');

    await page.locator('#plan-monthly').fill('2345');
    await page.locator('#limit-users').fill('25');
    const feature = page.getByRole('switch', { name: /^Dunning Management/ });
    await expect(feature).toHaveAttribute('aria-checked', String(before.features.dunningManagement));
    await feature.click();

    const updated = page.waitForResponse((r) => r.request().method() === 'PATCH');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    expect((await updated).status()).toBe(200);

    await expect(page).toHaveURL(`${LIST_URL}/${before.id}`, { timeout: 30_000 });
    await expect(detail(page, 'Monthly Price')).toHaveText(inr(2345), { timeout: 30_000 });
    await expect(usage(page, 'Maximum Users')).toHaveText('25');

    const after = await testPlan(request);
    expect(after.monthlyPrice).toBe(2345);
    expect(after.maxUsers).toBe(25);
    expect(after.features.dunningManagement).toBe(!before.features.dunningManagement);
    expect(after.annualPrice).toBe(before.annualPrice);
    expect(after.status).toBe('INACTIVE');
  });

  test('TC05: Plan search', async ({ page }) => {
    await openList(page);
    for (const term of [PLAN.name, PLAN.displayName.toLowerCase()]) {
      await search(page, term);
      await expect(rows(page)).toHaveCount(1);
      await expect(rows(page)).toContainText(PLAN.displayName);
    }
    await search(page, `no-such-plan-${RUN_ID}`);
    await expect(page.getByText(/adjust your search and filter criteria/)).toBeVisible();

    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(searchBox(page)).toHaveValue('');
    await expect(rows(page).first()).toBeVisible();
  });

  test('TC06: Plan filters', async ({ page, request }) => {
    const plan = await testPlan(request);
    await openList(page);

    async function apply(key: string, value: string, act: () => Promise<unknown>) {
      const done = page.waitForResponse((r) => isList(r, (q) => q.get(key) === value));
      await act();
      const { data } = await (await done).json();
      if (data.plans.length > 0) await expect(rows(page)).toHaveCount(data.plans.length);
      return data.plans as Array<{
        name: string;
        status: string;
        businessCategory: string;
        monthlyPrice: number;
      }>;
    }

    const inactive = await apply('status', 'INACTIVE', () =>
      page.getByLabel('Filter by plan status').selectOption('INACTIVE'),
    );
    expect(inactive.every((p) => p.status === 'INACTIVE')).toBe(true);
    expect(inactive.map((p) => p.name)).toContain(PLAN.name);

    const category = await apply('category', 'CONSULTING', () =>
      page.getByLabel('Filter by category').selectOption('CONSULTING'),
    );
    expect(category.every((p) => p.businessCategory === 'CONSULTING')).toBe(true);
    expect(category.map((p) => p.name)).toContain(PLAN.name);

    const price = String(plan.monthlyPrice);
    const min = page.getByLabel('Minimum monthly price');
    const max = page.getByLabel('Maximum monthly price');
    await apply('minPrice', price, () => min.fill(price));
    const ranged = await apply('maxPrice', price, () => max.fill(price));
    expect(ranged.every((p) => p.monthlyPrice === plan.monthlyPrice)).toBe(true);
    expect(ranged.map((p) => p.name)).toContain(PLAN.name);

    const rejected = page.waitForResponse((r) => isList(r, (q) => q.get('maxPrice') === '1'));
    await max.fill('1');
    expect((await rejected).status()).toBe(422);
    await expect(page.getByRole('alert').filter({ hasText: 'Validation failed' })).toBeVisible({
      timeout: 30_000,
    });

    await page.getByRole('button', { name: 'Reset Filters' }).click();
    await expect(min).toHaveValue('');
    await expect(page.getByLabel('Filter by plan status')).toHaveValue('ALL');
    await expect(page.getByLabel('Filter by category')).toHaveValue('ALL_CATEGORIES');
    await expect(rows(page).first()).toBeVisible();
  });

  test('TC07: Required field validations', async ({ page }) => {
    await openCreateForm(page);
    const counter = countCreates(page);
    await page.locator('#plan-monthly').fill('1');
    await page.getByRole('checkbox', { name: 'Monthly Billing' }).uncheck();
    await page.getByRole('checkbox', { name: 'Annual Billing' }).uncheck();
    await submit(page).click();

    await expect(page.getByText('Plan name must be at least 2 characters.')).toBeVisible();
    await expect(page.getByText('Display name must be at least 2 characters.')).toBeVisible();
    await expect(page.getByText('Enable at least one billing cycle')).toBeVisible();
    // Users, clients and invoices are required; storage defaults to Unlimited.
    await expect(page.getByText('Enter a whole number ≥ 1 or mark as Unlimited.')).toHaveCount(3);
    await expect(page).toHaveURL(`${LIST_URL}/create`);
    expect(counter.posts, 'no create request').toBe(0);
  });

  test('TC08: Pricing, trial and limit validations', async ({ page }) => {
    await openCreateForm(page);
    await fillValidPlan(page);
    const counter = countCreates(page);
    const limitError = page.getByText('Enter a whole number ≥ 1 or mark as Unlimited.');

    const cases = [
      ['#plan-monthly', '-1', 'Enter a valid non-negative monthly price.', '1234'],
      ['#plan-annual', '-1', 'Enter a valid non-negative annual price.', '12340'],
      ['#plan-trial', '366', 'Trial period must be between 0 and 365 days.', '14'],
      ['#plan-trial', '1.5', 'Trial period must be between 0 and 365 days.', '14'],
      ['#plan-trial', '-1', 'Trial period must be between 0 and 365 days.', '14'],
    ];
    for (const [field, bad, message, good] of cases) {
      await page.locator(field).fill(bad);
      await submit(page).click();
      await expect(page.getByText(message), `${field} = ${bad}`).toBeVisible();
      await page.locator(field).fill(good);
    }
    for (const bad of ['0', '2.5', '-3']) {
      await page.locator('#limit-users').fill(bad);
      await submit(page).click();
      await expect(limitError, `users limit = ${bad}`).toHaveCount(1);
    }
    expect(counter.posts, 'no create request for form-level errors').toBe(0);

    // Above the server maximum: passes the form, rejected by the API.
    await page.locator('#limit-users').fill('10000001');
    const rejected = page.waitForResponse((r) => r.request().method() === 'POST');
    await submit(page).click();
    expect((await rejected).status()).toBe(422);
    await expect(page.getByRole('alert').filter({ hasText: 'Validation failed' })).toBeVisible();
    await expect(page).toHaveURL(`${LIST_URL}/create`);
  });

  test('TC09: Unauthorized users cannot access Plan Management', async ({ page, request, playwright }) => {
    const plan = await testPlan(request);
    for (const url of [LIST_URL, `${LIST_URL}/create`, `${LIST_URL}/${plan.id}/edit`]) {
      await page.goto(url);
      await expect(page).toHaveURL(`${BASE_URL}/login`, { timeout: 30_000 });
    }

    const planUrl = `${API_URL}/admin/plans/${plan.id}`;
    // testPlan() leaves the admin auth cookie on `request`, so use a client with no cookies.
    const anonymous = await playwright.request.newContext();
    expect((await anonymous.get(`${API_URL}/admin/plans`)).status()).toBe(401);
    expect((await anonymous.patch(planUrl, { data: { monthlyPrice: 1 } })).status()).toBe(401);
    await anonymous.dispose();

    const owner = { email: `qa.plan.owner.${RUN_ID}@example.com`, password: `Qa!${RUN_ID}aZ` };
    const registered = await request.post(`${API_URL}/auth/register/business`, {
      data: {
        businessName: `QA Plan Owner ${RUN_ID}`,
        businessEmail: owner.email,
        phoneNumber: '+919876543210',
        password: owner.password,
        confirmPassword: owner.password,
      },
    });
    expect([201, 409]).toContain(registered.status());
    const headers = bearer(await apiLogin(request, owner.email, owner.password));
    expect((await request.get(`${API_URL}/admin/plans`, { headers })).status()).toBe(403);
    expect(
      (await request.patch(planUrl, { headers, data: { monthlyPrice: 1 } })).status(),
    ).toBe(403);
    expect(
      (await request.patch(`${planUrl}/status`, { headers, data: { status: 'ACTIVE' } })).status(),
    ).toBe(403);

    await login(page, owner.email, owner.password);
    await page.goto(LIST_URL);
    await expect(page).toHaveURL(`${BASE_URL}/dashboard/business`, { timeout: 30_000 });
    await expect(page.getByRole('heading', { name: 'Plan Management' })).toHaveCount(0);

    // The public plan list is open to everyone but must not expose an inactive plan.
    const publicPlans = await request.get(`${API_URL}/plans`);
    expect(publicPlans.status()).toBe(200);
    expect(await publicPlans.text()).not.toContain(PLAN.name);

    const after = await testPlan(request);
    expect(after.monthlyPrice, 'price unchanged').toBe(plan.monthlyPrice);
    expect(after.status).toBe('INACTIVE');
  });
});
