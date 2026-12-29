import { test, expect, type Page } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';
const INVALID_CREDENTIALS = 'Invalid email or password.';
const WRONG_PASSWORD = 'WrongPassword@123';

const USER_EMAIL = "huptech@gmail.com";
const USER_PASSWORD = "Huptech@1234";

function requireCredentials(): void {
  if (!USER_EMAIL || !USER_PASSWORD) {
    throw new Error('Set E2E_USER_EMAIL and E2E_USER_PASSWORD before running this test.');
  }
}

async function openLoginPage(page: Page): Promise<void> {
  await page.goto(`${BASE_URL}/login`);
  // The heading is typed out by client code, so full text means the form is hydrated.
  await expect(page.getByRole('heading', { name: 'Welcome to BillSphere' })).toHaveText(
    'Welcome to BillSphere',
    { timeout: 30_000 },
  );
}

function signInButton(page: Page) {
  return page.getByRole('button', { name: 'Sign In', exact: true });
}

/** Records login API calls so client-side validation tests can assert none were sent. */
function trackLoginRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/auth/login') && request.method() === 'POST') {
      requests.push(request.url());
    }
  });
  return requests;
}

async function submitLogin(page: Page, email: string, password: string) {
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);

  const responsePromise = page.waitForResponse(
    (res) => res.url().includes('/auth/login') && res.request().method() === 'POST',
  );
  await signInButton(page).click();
  return responsePromise;
}

async function expectRejectedLogin(page: Page, email: string): Promise<void> {
  const response = await submitLogin(page, email, WRONG_PASSWORD);

  expect(response.status()).toBe(401);
  await expect(page.getByRole('alert').filter({ hasText: INVALID_CREDENTIALS })).toBeVisible();
  await expect(page).toHaveURL(`${BASE_URL}/login`);
}

test.describe('BillSphere - Login', () => {
  test('TC01 - Login page loads successfully', async ({ page }) => {
    await openLoginPage(page);

    await expect(page.locator('#login-email')).toBeVisible();
    await expect(page.locator('#login-password')).toBeVisible();
    await expect(page.locator('#login-remember')).not.toBeChecked();
    await expect(signInButton(page)).toBeEnabled();
  });

  test('TC02 - Valid credentials open the dashboard', async ({ page }) => {
    requireCredentials();
    await openLoginPage(page);

    const response = await submitLogin(page, USER_EMAIL, USER_PASSWORD);
    expect(response.status()).toBe(200);

    const body = await response.json();
    const accountType: string = body.data.user.accountType;
    // Customer accounts have no dashboard, so only these two can succeed.
    expect(['BUSINESS', 'SUPER_ADMIN']).toContain(accountType);

    const dashboard = accountType === 'SUPER_ADMIN' ? 'admin' : 'business';
    await expect(page).toHaveURL(`${BASE_URL}/dashboard/${dashboard}`, { timeout: 30_000 });
    if (accountType === 'BUSINESS') {
      await expect(page.getByRole('heading', { name: 'Business Dashboard' })).toBeVisible();
    }
  });

  test('TC03 - Incorrect password is rejected', async ({ page }) => {
    requireCredentials();
    await openLoginPage(page);

    await expectRejectedLogin(page, USER_EMAIL);
  });

  test('TC04 - Unregistered email is rejected', async ({ page }) => {
    await openLoginPage(page);

    await expectRejectedLogin(page, `no-such-user-${Date.now()}@example.com`);
  });

  test('TC05 - Both fields empty', async ({ page }) => {
    const requests = trackLoginRequests(page);
    await openLoginPage(page);

    await signInButton(page).click();

    await expect(page.locator('#login-email-error')).toHaveText('Email address is required.');
    await expect(page.locator('#login-password-error')).toHaveText('Password is required.');
    expect(requests).toHaveLength(0);
  });

  test('TC06 - Email field empty', async ({ page }) => {
    const requests = trackLoginRequests(page);
    await openLoginPage(page);

    await page.locator('#login-password').fill(WRONG_PASSWORD);
    await signInButton(page).click();

    await expect(page.locator('#login-email-error')).toHaveText('Email address is required.');
    await expect(page.locator('#login-password-error')).toHaveCount(0);
    expect(requests).toHaveLength(0);
  });

  test('TC07 - Password field empty', async ({ page }) => {
    const requests = trackLoginRequests(page);
    await openLoginPage(page);

    await page.locator('#login-email').fill('qa.user@example.com');
    await signInButton(page).click();

    await expect(page.locator('#login-password-error')).toHaveText('Password is required.');
    await expect(page.locator('#login-email-error')).toHaveCount(0);
    expect(requests).toHaveLength(0);
  });

  test('TC08 - Invalid email format', async ({ page }) => {
    const requests = trackLoginRequests(page);
    await openLoginPage(page);

    await page.locator('#login-email').fill('invalid-email');
    await page.locator('#login-password').fill(WRONG_PASSWORD);
    await signInButton(page).click();

    await expect(page.locator('#login-email-error')).toHaveText(
      'Please enter a valid email address.',
    );
    expect(requests).toHaveLength(0);
  });

  test('TC09 - Password visibility toggle', async ({ page }) => {
    await openLoginPage(page);
    const password = page.locator('#login-password');
    await password.fill(WRONG_PASSWORD);
    await expect(password).toHaveAttribute('type', 'password');

    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(password).toHaveAttribute('type', 'text');

    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(password).toHaveAttribute('type', 'password');
    await expect(password).toHaveValue(WRONG_PASSWORD);
  });

  test('TC10 - Protected routes redirect without authentication', async ({ page }) => {
    for (const route of ['/dashboard/admin', '/dashboard/business']) {
      await page.goto(`${BASE_URL}${route}`);

      await expect(page).toHaveURL(`${BASE_URL}/login`, { timeout: 30_000 });
      await expect(page.locator('#login-email')).toBeVisible();
    }
  });
});
