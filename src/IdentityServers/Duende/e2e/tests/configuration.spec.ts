import { expect, test } from '@playwright/test';
import { signIn } from './sign-in.js';

test.beforeEach(async ({ page }) => {
  await signIn(page);
});

test('client configuration tabs switch without submitting', async ({ page }) => {
  await page.goto('/Client');
  await page.locator('tbody').getByRole('link', { name: 'Edit' }).first().click();
  for (const tab of ['Basics', 'Authentication', 'Token', 'Consent', 'Device Flow', 'Name']) {
    const link = page.getByRole('tab', { name: tab, exact: true });
    await link.click();
    await expect(link).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator((await link.getAttribute('href'))!)).toBeVisible();
  }
});

test('API and identity resource editors expose their own actions', async ({ page }) => {
  for (const resource of ['ApiResource', 'IdentityResource']) {
    await page.goto('/' + resource);
    await page.locator('tbody').getByRole('link', { name: 'Edit' }).first().click();
    await expect(page.getByRole('link', { name: 'Manage Properties' })).toBeVisible();
    if (resource === 'ApiResource') {
      await expect(page.getByRole('link', { name: 'Manage Secrets' })).toBeVisible();
      await page.getByRole('link', { name: 'Manage Scopes' }).click();
      await expect(page.locator('select[name=Scope]')).toBeAttached();
    }
  }
});

test('API scope defaults and cancel deletion', async ({ page }) => {
  await page.goto('/ApiScope/Edit');
  await expect(page.getByLabel('Enabled')).toBeChecked();
  await expect(page.getByLabel('Show in discovery document')).toBeChecked();
  await page.getByRole('link', { name: 'Cancel' }).click();
  await page.locator('tbody').getByRole('link', { name: 'Delete' }).first().click();
  await expect(page.getByRole('heading', { name: 'Delete API scope?' })).toBeVisible();
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page.getByRole('heading', { name: 'API scopes' })).toBeVisible();
});

test('clone form proposes a distinct client ID and keeps the original accessible', async ({ page }) => {
  await page.goto('/Client');
  const client = page.locator('tbody tr').first();
  const original = await client.locator('td').first().innerText();
  await client.getByRole('link', { name: 'Clone' }).click();
  await expect(page.getByRole('heading', { name: 'Clone ' + original })).toBeVisible();
  await expect(page.locator('#ClientId')).not.toHaveValue(original);
  await page.locator('.breadcrumb').getByRole('link', { name: original, exact: true }).click();
  await expect(page.locator('#ClientId')).toHaveValue(original);
});
