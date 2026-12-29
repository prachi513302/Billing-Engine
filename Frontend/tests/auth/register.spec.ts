import { test, expect, type Page } from '@playwright/test';

const BASE_URL = 'http://localhost:3000';
const REGISTER_API = '/auth/register/business';
const VALID_PASSWORD = 'QaTest@12345';
const EXISTING_EMAIL = 'ABC@gmail.com';

const FIELDS = {
  businessName: '#business-name',
  email: '#business-email',
  phone: '#business-phone',
  password: '#business-password',
  confirmPassword: '#business-confirm-password',
} as const;

type FormData = Record<keyof typeof FIELDS, string>;

function validData(overrides: Partial<FormData> = {}): FormData {
  const stamp = Date.now();
  return {
    businessName: `QA Test Business ${stamp}`,
    email: `qa.reg.${stamp}@example.com`,
    phone: '+91 90000 00001',
    password: VALID_PASSWORD,
    confirmPassword: VALID_PASSWORD,
    ...overrides,
  };
}

async function openRegisterPage(page: Page, path = '/register'): Promise<void> {
  // The form is server-rendered; waiting for network idle lets React hydrate before typing.
  await page.goto(`${BASE_URL}${path}`, { waitUntil: 'networkidle' });
  await expect(page.locator(FIELDS.businessName)).toBeEditable();
}

async function fillForm(page: Page, data: FormData): Promise<void> {
  for (const key of Object.keys(FIELDS) as Array<keyof FormData>) {
    await page.locator(FIELDS[key]).fill(data[key]);
  }
}

function submitButton(page: Page) {
  return page.getByRole('button', { name: 'Register Business' });
}

function errorFor(page: Page, field: keyof typeof FIELDS) {
  return page.locator(`${FIELDS[field]}-error`);
}

/** Records registration API calls so client-side validation tests can assert none were sent. */
function trackRegisterRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes(REGISTER_API) && request.method() === 'POST') {
      requests.push(request.url());
    }
  });
  return requests;
}

async function submitAndWaitForApi(page: Page) {
  const responsePromise = page.waitForResponse(
    (res) => res.url().includes(REGISTER_API) && res.request().method() === 'POST',
  );
  await submitButton(page).click();
  return responsePromise;
}

async function expectBlockedByValidation(page: Page, requests: string[]): Promise<void> {
  await expect(
    page.getByRole('alert').filter({ hasText: 'Please review and fix the highlighted fields.' }),
  ).toBeVisible();
  expect(requests).toHaveLength(0);
}

test.describe('BillSphere - Business Registration', () => {
  test('TC01 - Registration page loads successfully', async ({ page }) => {
    for (const path of ['/register', '/register/business']) {
      await openRegisterPage(page, path);

      await expect(
        page.getByRole('heading', { name: 'Create Your Business Account' }),
      ).toBeVisible();
      for (const selector of Object.values(FIELDS)) {
        await expect(page.locator(selector)).toBeVisible();
      }
      await expect(submitButton(page)).toBeEnabled();
    }
  });

  test('TC02 - Valid details create an account', async ({ page }) => {
    await openRegisterPage(page);
    await fillForm(page, validData());

    const response = await submitAndWaitForApi(page);
    expect(response.status()).toBe(201);

    await expect(page).toHaveURL(`${BASE_URL}/login?registered=business`, { timeout: 30_000 });
    await expect(
      page.getByRole('status').filter({ hasText: 'Business account created successfully!' }),
    ).toBeVisible();
  });

  test('TC03 - Already registered email is rejected', async ({ page }) => {
    if (!EXISTING_EMAIL) {
      throw new Error('Set E2E_USER_EMAIL to an already registered test account.');
    }
    await openRegisterPage(page);
    await fillForm(page, validData({ email: EXISTING_EMAIL }));

    const response = await submitAndWaitForApi(page);
    expect(response.status()).toBe(409);

    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: 'An account with this email address is already registered.' }),
    ).toBeVisible();
    await expect(page).toHaveURL(`${BASE_URL}/register`);
  });

  test('TC04 - All fields empty', async ({ page }) => {
    const requests = trackRegisterRequests(page);
    await openRegisterPage(page);

    await submitButton(page).click();

    await expect(errorFor(page, 'businessName')).toHaveText(
      'Business name must be at least 2 characters.',
    );
    await expect(errorFor(page, 'email')).toHaveText('Email address is required.');
    await expect(errorFor(page, 'phone')).toHaveText('Please enter a valid phone number.');
    await expect(errorFor(page, 'password')).toHaveText(
      'Password must be at least 8 characters long.',
    );
    await expect(errorFor(page, 'confirmPassword')).toHaveText('Please confirm your password.');
    await expectBlockedByValidation(page, requests);
  });

  test('TC05 - Email field empty', async ({ page }) => {
    const requests = trackRegisterRequests(page);
    await openRegisterPage(page);
    await fillForm(page, validData({ email: '' }));

    await submitButton(page).click();

    await expect(errorFor(page, 'email')).toHaveText('Email address is required.');
    await expectBlockedByValidation(page, requests);
  });

  test('TC06 - Password field empty', async ({ page }) => {
    const requests = trackRegisterRequests(page);
    await openRegisterPage(page);
    await fillForm(page, validData({ password: '' }));

    await submitButton(page).click();

    await expect(errorFor(page, 'password')).toHaveText(
      'Password must be at least 8 characters long.',
    );
    await expect(errorFor(page, 'confirmPassword')).toHaveText('Passwords do not match.');
    await expectBlockedByValidation(page, requests);
  });

  test('TC07 - Invalid email format', async ({ page }) => {
    const requests = trackRegisterRequests(page);
    await openRegisterPage(page);
    await fillForm(page, validData({ email: 'invalid-email' }));

    await submitButton(page).click();

    await expect(errorFor(page, 'email')).toHaveText('Please enter a valid email address.');
    await expectBlockedByValidation(page, requests);
  });

  test('TC08 - Weak password', async ({ page }) => {
    const requests = trackRegisterRequests(page);
    await openRegisterPage(page);
    await fillForm(page, validData({ password: 'password', confirmPassword: 'password' }));

    await submitButton(page).click();

    await expect(errorFor(page, 'password')).toHaveText('Include at least one uppercase letter.');
    await expectBlockedByValidation(page, requests);
  });

  test('TC09 - Password and confirm password mismatch', async ({ page }) => {
    const requests = trackRegisterRequests(page);
    await openRegisterPage(page);
    await fillForm(page, validData({ confirmPassword: 'Different@12345' }));

    await submitButton(page).click();

    await expect(errorFor(page, 'confirmPassword')).toHaveText('Passwords do not match.');
    await expectBlockedByValidation(page, requests);
  });

  test('TC10 - Password visibility toggles work independently', async ({ page }) => {
    await openRegisterPage(page);
    const password = page.locator(FIELDS.password);
    const confirm = page.locator(FIELDS.confirmPassword);
    await password.fill(VALID_PASSWORD);
    await confirm.fill(VALID_PASSWORD);

    for (const [field, other] of [
      [password, confirm],
      [confirm, password],
    ]) {
      // Each toggle button sits beside its input inside the same wrapper.
      const toggle = field.locator('..').getByRole('button');

      await expect(toggle).toHaveAccessibleName('Show password');
      await toggle.click();
      await expect(field).toHaveAttribute('type', 'text');
      await expect(other).toHaveAttribute('type', 'password');

      await expect(toggle).toHaveAccessibleName('Hide password');
      await toggle.click();
      await expect(field).toHaveAttribute('type', 'password');
      await expect(field).toHaveValue(VALID_PASSWORD);
    }
  });
});
