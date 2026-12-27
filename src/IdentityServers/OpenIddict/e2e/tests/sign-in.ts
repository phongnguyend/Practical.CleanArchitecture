import { expect, type Page } from '@playwright/test';

export async function signIn(page: Page) {
  const { E2E_USERNAME, E2E_PASSWORD } = process.env;
  if (!E2E_USERNAME || !E2E_PASSWORD) {
    throw new Error('Set E2E_USERNAME and E2E_PASSWORD for a development Global Administrator.');
  }
  await page.goto('/Account/Login');
  await expect(page.locator('.wordmark')).toContainText('OpenIddict');
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill(E2E_USERNAME);
  await page.getByLabel('Password', { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Administration' })).toBeVisible();
}
