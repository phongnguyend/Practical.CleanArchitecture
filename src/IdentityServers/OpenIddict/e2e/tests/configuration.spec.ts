import { expect, test } from '@playwright/test';
import { signIn } from './sign-in.js';

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test('application rejects a relative redirect URI', async ({ page }) => {
  await page.goto('/Applications/Edit');
  await expect(page.getByLabel('OpenIddict permissions')).toHaveValue(/authorization_code/);
  await page.getByLabel('Client ID').fill('invalid-redirect-test');
  await page.locator('#RedirectUris').fill('/relative');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toContainText('absolute URI');
});

test('inspect registrations and cancel deletion', async ({ page }) => {
  for (const name of ['Applications', 'Scopes']) {
    await page.goto('/' + name);
    const row = page.locator('tbody tr').first();
    await row.getByRole('link', { name: 'Edit' }).click();
    await expect(page.locator('#Name')).not.toHaveValue('');
    await expect(page.locator(name === 'Applications' ? '#Permissions' : '#Resources')).toBeVisible();
    await page.getByRole('link', { name: 'Cancel' }).click();
    await row.getByRole('link', { name: 'Delete' }).click();
    await page.getByRole('link', { name: 'Cancel' }).click();
    await expect(row).toBeVisible();
  }
});

test('authorization pagination and revocation confirmation', async ({ page }) => {
  await page.goto('/Authorizations');
  const next = page.getByRole('link', { name: 'Next' });
  if (await next.isVisible()) {
    await next.click();
    await expect(page.getByText('Page 2', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Previous' }).click();
  }
  await expect(page.getByText('Page 1', { exact: true })).toBeVisible();
  const grant = page.getByRole('link', { name: 'Revoke' }).first();
  if (await grant.isVisible()) {
    await grant.click();
    await expect(page.getByRole('heading', { name: 'Revoke authorization?' })).toBeVisible();
    await page.getByRole('link', { name: 'Cancel' }).click();
    await expect(grant).toBeVisible();
  }
});

test('post-logout URI validation preserves the other application fields', async ({ page }) => {
  await page.goto('/Applications/Edit');
  await page.getByLabel('Client ID').fill('invalid-logout-test');
  await page.locator('#RedirectUris').fill('https://example.invalid/login');
  await page.locator('#PostLogoutRedirectUris').fill('https://example.invalid/#fragment');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toContainText('without fragments');
  await expect(page.locator('#RedirectUris')).toHaveValue('https://example.invalid/login');
  await expect(page.getByLabel('Client ID')).toHaveValue('invalid-logout-test');
});
