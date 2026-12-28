import { expect, test } from '@playwright/test';
import { signIn } from './sign-in.js';

test('anonymous access, login controls, registration and recovery', async ({ page }) => {
  await page.goto('/User');
  await expect(page).toHaveURL(/\/Account\/Login\?ReturnUrl=/i);
  await expect(page.locator('.wordmark')).toContainText('OpenIddict');
  await expect(page.getByRole('link', { name: 'Roles' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Show password' }).click();
  await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Hide password' }).click();
  await page.getByRole('button', { name: 'Toggle dark mode' }).click();
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('button', { name: 'Request password reset' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to sign in' }).click();
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page.getByRole('button', { name: 'Register', exact: true })).toBeVisible();
});

test('session details, password settings and external logins', async ({ page }) => {
  await signIn(page);
  await expect(page.locator('main')).toContainText('Expires');
  await page.getByRole('link', { name: 'Manage account' }).click();
  await expect(page).toHaveURL(/\/Identity\/Account\/Manage$/i);
  await expect(page.getByRole('link', { name: 'Manage phone' })).toBeVisible();
  await page.getByRole('link', { name: 'Two-factor authentication', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Two-factor authentication', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'External logins' }).click();
  await expect(page.getByRole('heading', { name: /Manage your external logins/ })).toBeVisible();
  await page.getByRole('link', { name: 'Password', exact: true }).click();
  await expect(page.locator('main input[type=password]').first()).toBeVisible();
});

test('signed out sessions cannot reopen administration', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'Sign out', exact: true }).click();
  await page.goto('/Role');
  await expect(page).toHaveURL(/\/Account\/Login\?ReturnUrl=/i);
});

test('account management is only served by Identity pages', async ({ page }) => {
  await signIn(page);
  await page.getByRole('link', { name: 'My account', exact: true }).click();
  await expect(page).toHaveURL(/\/Identity\/Account\/Manage$/i);
  for (const path of ['/Manage', '/Manage/Index', '/Manage/ManageLogins', '/Manage/ChangePassword']) {
    const response = await page.request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(404);
  }
});

test('account settings stay usable on small screens and show the current section', async ({ page }) => {
  await signIn(page);
  await page.goto('/Identity/Account/Manage');
  const navigation = page.getByRole('navigation', { name: 'Account settings' });
  await expect(navigation.getByRole('link')).toHaveCount(8);
  await expect(page.getByRole('link', { name: 'Manage phone' })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole('button', { name: 'Toggle dark mode' }).click();
  for (const section of ['Profile', 'Email', 'Phone', 'External logins', 'Two-factor authentication', 'Password', 'Devices', 'Personal data']) {
    const link = navigation.getByRole('link', { name: section, exact: true });
    await link.click();
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(navigation.locator('[aria-current]')).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (section === 'Phone') {
      await expect(page.getByRole('heading', { name: 'Manage phone' })).toBeVisible();
      await expect(page.getByLabel('Phone number', { exact: true })).toBeVisible();
    }
    if (section === 'Password') {
      const current = page.getByLabel('Current password', { exact: true });
      await page.getByRole('button', { name: 'Show password' }).first().click();
      await expect(current).toHaveAttribute('type', 'text');
      await page.getByRole('button', { name: 'Hide password' }).click();
      await expect(current).toHaveAttribute('type', 'password');
    }
  }
  await expect(page.getByRole('button', { name: 'Download data' })).toBeVisible();
  await page.getByRole('link', { name: 'Delete account', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Permanently delete account' })).toBeVisible();
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page).toHaveURL(/\/PersonalData$/);
});

test('a disposable member can add, edit and remove an unverified phone number', async ({ page }) => {
  test.skip(process.env.E2E_PHONE_WRITES !== '1', 'Requires a disposable member without a phone number.');
  const { E2E_MEMBER_USERNAME, E2E_MEMBER_PASSWORD } = process.env;
  if (!E2E_MEMBER_USERNAME || !E2E_MEMBER_PASSWORD || E2E_MEMBER_USERNAME === process.env.E2E_USERNAME) {
    throw new Error('Provide a separate disposable member account.');
  }
  await page.goto('/Account/Login?ReturnUrl=/Identity/Account/Manage');
  await page.getByLabel('Username', { exact: true }).fill(E2E_MEMBER_USERNAME);
  await page.getByLabel('Password', { exact: true }).fill(E2E_MEMBER_PASSWORD);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await page.getByRole('link', { name: 'Manage phone' }).click();
  const number = page.getByLabel('Phone number', { exact: true });
  const save = page.getByRole('button', { name: 'Save phone number' });
  await expect(number).toHaveValue('');
  await number.fill('invalid');
  await save.click();
  await expect(page.getByText('Enter a valid phone number.')).toBeVisible();
  for (const value of ['+12025550110', '+12025550111']) {
    await number.fill(value);
    await save.click();
    await expect(page.getByText('Your phone number was saved.')).toBeVisible();
    await page.reload();
    await expect(number).toHaveValue(value);
    await expect(page.getByText('Unverified', { exact: true })).toBeVisible();
  }
  const remove = page.getByText('Remove phone number', { exact: true });
  await remove.click();
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(number).toHaveValue('+12025550111');
  await remove.click();
  await page.getByRole('button', { name: 'Confirm removal' }).click();
  await expect(page.getByText('Your phone number was removed.')).toBeVisible();
  await page.reload();
  await expect(number).toHaveValue('');
});

test('a disposable member can rename, revoke and restore the current browser', async ({ page, context }) => {
  test.skip(process.env.E2E_IDENTITY_WRITES !== '1' || !process.env.E2E_MEMBER_USERNAME, 'Requires a disposable member.');
  const { E2E_MEMBER_USERNAME, E2E_MEMBER_PASSWORD } = process.env;
  if (!E2E_MEMBER_USERNAME || !E2E_MEMBER_PASSWORD || E2E_MEMBER_USERNAME === process.env.E2E_USERNAME) {
    throw new Error('Provide a separate disposable member account.');
  }
  await page.goto('/Account/Login?ReturnUrl=/Identity/Account/Manage');
  await page.getByLabel('Username', { exact: true }).fill(E2E_MEMBER_USERNAME);
  await page.getByLabel('Password', { exact: true }).fill(E2E_MEMBER_PASSWORD);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  const openDevices = async () => {
    await page.getByRole('navigation', { name: 'Account settings' }).getByRole('link', { name: 'Devices' }).click();
  };
  await openDevices();
  await page.setViewportSize({ width: 375, height: 812 });
  const current = page.getByRole('article').filter({ hasText: 'This browser' });
  await expect(current).toHaveCount(1);
  await current.getByText('Manage', { exact: true }).click();
  await current.getByLabel('Device name').fill('Test browser');
  await current.getByRole('button', { name: 'Rename' }).click();
  await expect(current).toHaveAccessibleName('Test browser');
  await current.getByText('Manage', { exact: true }).click();
  await current.getByText('Revoke registration', { exact: true }).click();
  await current.getByRole('button', { name: 'Confirm revoke' }).click();
  await expect(current.getByText('Revoked', { exact: true })).toBeVisible();

  // Sign in again with the same browser identifier and a fresh session.
  await context.clearCookies({ name: /^(?!__Host-ClassifiedAds[.]Device$)/ });
  await page.goto('/Account/Login?ReturnUrl=/Identity/Account/Manage');
  await page.getByLabel('Username', { exact: true }).fill(E2E_MEMBER_USERNAME);
  await page.getByLabel('Password', { exact: true }).fill(E2E_MEMBER_PASSWORD);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await openDevices();
  await expect(current).toHaveAccessibleName('Test browser');
  await current.getByText('Manage', { exact: true }).click();
  await current.getByRole('button', { name: 'Restore registration' }).click();
  await expect(current.getByText('Revoked', { exact: true })).toHaveCount(0);
  await expect(current.getByText('Manage', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByRole('navigation', { name: 'Account settings' }).getByRole('link', { name: 'Personal data' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download data' }).click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  const { Devices } = JSON.parse(Buffer.concat(chunks).toString());
  expect(Devices).toContainEqual(expect.objectContaining({ DeviceName: 'Test browser' }));
  expect(Devices.some((device: object) => 'DeviceIdentifier' in device)).toBe(false);
});
