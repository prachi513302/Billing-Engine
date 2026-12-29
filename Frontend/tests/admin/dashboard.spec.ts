import { test, expect, type Page } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';
const API_URL = 'http://localhost:4000/api/v1';

const ADMIN_EMAIL = "billsphere@gmail.com";
const ADMIN_PASSWORD = "admin";
const USER_EMAIL = "huptech@gmail.com";
const USER_PASSWORD = "Huptech@1234";

const CARDS = [
  { title: 'Total Businesses', field: 'totalBusinesses', money: false },
  { title: 'Active Businesses', field: 'activeBusinesses', money: false },
  { title: 'Total Subscriptions', field: 'totalSubscriptions', money: false },
  { title: 'Active Subscriptions', field: 'activeSubscriptions', money: false },
  { title: 'Monthly Recurring Revenue', field: 'monthlyRecurringRevenue', money: true },
  { title: 'Total Revenue', field: 'totalRevenue', money: true },
  { title: 'Pending Payments', field: 'pendingPayments', money: false },
  { title: 'Failed Payments', field: 'failedPayments', money: false },
] as const;

const SECTION_HEADINGS = [
  'Revenue Overview',
  'Subscription Distribution',
  'Recent Businesses',
  'Recent Transactions',
];

// `url` differs from the sidebar href only where the app redirects.
const MENU = [
  { label: 'Business Management', url: '/dashboard/admin/businesses' },
  { label: 'Plan Management', url: '/dashboard/admin/plans' },
  { label: 'Subscription Management', url: '/dashboard/admin/subscriptions' },
  { label: 'Invoice Management', url: '/dashboard/admin/invoices' },
  { label: 'Payment Management', url: '/dashboard/admin/payments/transactions' },
  { label: 'Reports & Analytics', url: '/dashboard/admin/reports' },
  { label: 'Notifications', url: '/dashboard/admin/notifications' },
  { label: 'Platform Settings', url: '/dashboard/admin/settings' },
  { label: 'Dashboard', url: '/dashboard/admin' },
];

async function login(page: Page, email: string, password: string) {
  if (!email || !password) {
    throw new Error('Set the E2E_ADMIN_* and E2E_USER_* environment variables.');
  }

  await page.goto(`${BASE_URL}/login`);
  // The heading is typed out by client code, so full text means the form is hydrated.
  await expect(page.getByRole('heading', { name: 'Welcome to BillSphere' })).toHaveText(
    'Welcome to BillSphere',
    { timeout: 30_000 },
  );
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);

  const responsePromise = page.waitForResponse(
    (res) => res.url().includes('/auth/login') && res.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();

  const response = await responsePromise;
  expect(response.status(), 'login API status').toBe(200);
  return (await response.json()).data as {
    accessToken: string;
    user: { fullName: string; email: string; accountType: string };
  };
}

async function loginAsAdmin(page: Page) {
  const session = await login(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  expect(session.user.accountType).toBe('SUPER_ADMIN');
  await expect(page).toHaveURL(`${BASE_URL}/dashboard/admin`, { timeout: 30_000 });
  return session;
}

function statistics(page: Page) {
  return page.getByRole('region', { name: 'Platform Statistics' });
}

function sidebar(page: Page) {
  return page.getByRole('navigation', { name: 'Admin sidebar navigation' });
}

function logoutButton(page: Page) {
  return page.getByRole('button', { name: 'Logout', exact: true });
}

async function expectDashboardLoaded(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Super Admin Dashboard' })).toBeVisible();
  await expect(statistics(page).getByRole('article')).toHaveCount(CARDS.length, {
    timeout: 20_000,
  });
  for (const name of SECTION_HEADINGS) {
    await expect(page.getByRole('heading', { name })).toBeVisible();
  }
}

/** Number of statistic cards sharing the first card's row. */
async function cardsPerRow(page: Page): Promise<number> {
  const tops = await statistics(page)
    .getByRole('article')
    .evaluateAll((cards) => cards.map((card) => (card as HTMLElement).offsetTop));
  return tops.filter((top) => top === tops[0]).length;
}

test.describe('BillSphere - Super Admin Dashboard', () => {
  test('TC01 - Dashboard loads successfully', async ({ page }) => {
    await loginAsAdmin(page);

    await expectDashboardLoaded(page);
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
  });

  test('TC02 - Metric cards match the overview API', async ({ page }) => {
    const overviewPromise = page.waitForResponse(
      (res) => res.url().includes('/admin/dashboard/overview') && res.request().method() === 'GET',
    );
    await loginAsAdmin(page);
    const overview = (await (await overviewPromise).json()).data;

    const inr = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    });

    for (const { title, field, money } of CARDS) {
      const card = statistics(page)
        .getByRole('article')
        .filter({ has: page.getByText(title, { exact: true }) });
      const value = Number(overview[field]);

      await expect(card.locator('p').nth(1), title).toHaveText(
        money ? inr.format(value) : value.toLocaleString('en-IN'),
      );
    }
  });

  test('TC03 - Sidebar navigation works', async ({ page }) => {
    test.setTimeout(180_000); // the dev server compiles each route on first visit
    await loginAsAdmin(page);

    for (const { label, url } of MENU) {
      const link = sidebar(page).getByRole('link', { name: label, exact: true });
      await link.click();

      await expect(page).toHaveURL(`${BASE_URL}${url}`, { timeout: 30_000 });
      await expect(link, `${label} is highlighted`).toHaveClass(/font-semibold/);
    }
  });

  test('TC04 - Admin profile information is shown', async ({ page }) => {
    const { user } = await loginAsAdmin(page);
    await expectDashboardLoaded(page);

    for (const area of [page.getByRole('banner').last(), page.getByRole('complementary').first()]) {
      await expect(area.getByText(user.fullName, { exact: true })).toBeVisible();
      await expect(area.getByText(user.email, { exact: true })).toBeVisible();
    }
    await expect(page.getByText('SUPER ADMIN', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: `Welcome back, ${user.fullName}` }),
    ).toBeVisible();
  });

  test('TC05 - Dashboard survives a page refresh', async ({ page }) => {
    await loginAsAdmin(page);
    await expectDashboardLoaded(page);

    const refreshPromise = page.waitForResponse((res) => res.url().includes('/auth/refresh'));
    await page.reload();

    expect((await refreshPromise).status()).toBe(200);
    await expect(page).toHaveURL(`${BASE_URL}/dashboard/admin`);
    await expectDashboardLoaded(page);
  });

  test('TC06 - API failure shows an error and Retry recovers', async ({ page }) => {
    const message = 'Simulated dashboard failure';
    const pattern = '**/admin/dashboard/overview';
    await page.route(pattern, (route) =>
      route.fulfill({
        status: 500,
        headers: {
          'access-control-allow-origin': BASE_URL,
          'access-control-allow-credentials': 'true',
        },
        contentType: 'application/json',
        body: JSON.stringify({ success: false, message, code: 'INTERNAL_SERVER_ERROR' }),
      }),
    );
    await loginAsAdmin(page);

    const error = page.getByRole('alert').filter({ hasText: message });
    await expect(error).toBeVisible({ timeout: 20_000 });
    // The other sections load independently of the failed one.
    for (const name of SECTION_HEADINGS) {
      await expect(page.getByRole('heading', { name })).toBeVisible();
    }

    await page.unroute(pattern);
    await error.getByRole('button', { name: 'Retry' }).click();

    await expect(statistics(page).getByRole('article')).toHaveCount(CARDS.length);
    await expect(error).toHaveCount(0);
  });

  test('TC07 - Loading skeletons show while data is pending', async ({ page }) => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/admin/dashboard/overview', async (route) => {
      await gate;
      await route.continue();
    });
    await loginAsAdmin(page);

    await expect(statistics(page).locator('.animate-pulse')).toHaveCount(CARDS.length);
    await expect(statistics(page).getByRole('article')).toHaveCount(0);

    release();

    await expect(statistics(page).getByRole('article')).toHaveCount(CARDS.length);
    await expect(statistics(page).locator('.animate-pulse')).toHaveCount(0);
  });

  test('TC08 - Non-admin users cannot access the dashboard', async ({ page, request }) => {
    const session = await login(page, USER_EMAIL, USER_PASSWORD);
    expect(session.user.accountType).toBe('BUSINESS');
    await expect(page).toHaveURL(`${BASE_URL}/dashboard/business`, { timeout: 30_000 });

    await page.goto(`${BASE_URL}/dashboard/admin`);
    await expect(page).toHaveURL(`${BASE_URL}/dashboard/business`, { timeout: 30_000 });
    await expect(statistics(page)).toHaveCount(0);

    // `request` has its own cookie jar, so only the header below authenticates.
    const endpoint = `${API_URL}/admin/dashboard/overview`;
    const forbidden = await request.get(endpoint, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    });
    expect(forbidden.status()).toBe(403);
    expect((await request.get(endpoint)).status()).toBe(401);
  });

  test('TC09 - Admin can log out', async ({ page }) => {
    await loginAsAdmin(page);
    await expectDashboardLoaded(page);

    const logoutPromise = page.waitForResponse((res) => res.url().includes('/auth/logout'));
    await logoutButton(page).click();

    expect((await logoutPromise).status()).toBe(200);
    await expect(page).toHaveURL(`${BASE_URL}/login`);

    await page.goto(`${BASE_URL}/dashboard/admin`);
    await expect(page).toHaveURL(`${BASE_URL}/login`, { timeout: 30_000 });
  });

  test('TC10 - Layout is responsive and usable', async ({ page }) => {
    await loginAsAdmin(page);
    await expectDashboardLoaded(page);

    for (const { width, columns } of [
      { width: 1440, columns: 4 },
      { width: 768, columns: 2 },
      { width: 375, columns: 1 },
    ]) {
      await test.step(`${width}px wide`, async () => {
        await page.setViewportSize({ width, height: 900 });

        await expect.poll(() => cardsPerRow(page), `cards per row at ${width}px`).toBe(columns);

        const overflow = await page
          .getByRole('main')
          .evaluate((main) => main.scrollWidth - main.clientWidth);
        expect.soft(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);

        const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
        const hasMenuButton = await menuButton.isVisible();
        if (hasMenuButton) await menuButton.click();

        await expect
          .soft(sidebar(page), `navigation reachable at ${width}px`)
          .toBeVisible({ timeout: 3_000 });
        await expect
          .soft(logoutButton(page).first(), `logout reachable at ${width}px`)
          .toBeVisible({ timeout: 3_000 });

        const close = page.getByRole('button', { name: 'Close navigation' });
        if (hasMenuButton && (await close.isVisible())) await close.click();
      });
    }
  });
});
