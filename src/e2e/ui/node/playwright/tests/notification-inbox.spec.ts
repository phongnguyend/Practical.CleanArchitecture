import { randomUUID } from 'node:crypto';
import { test, expect } from '../support/fixtures.js';

test('notification bell opens the shared inbox', async ({ app, page }) => {
  await page.getByRole('link', { name: 'Notifications', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Refresh inbox', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Refresh inbox', exact: true }).click();
  await expect(page.getByText(/Unable to load notifications/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Previous', exact: true })).toBeDisabled();
});

const queueTest = process.env.E2E_ALLOW_WRITES === '1' ? test : test.skip;
queueTest('playground message appears in inbox and can be marked read', async ({ app, page }) => {
  await page.goto('/admin/playgrounds/mobile-push');
  const provider = page.getByRole('status').filter({ hasText: 'Provider:' });
  await expect(provider).toBeVisible();
  test.skip(!(await provider.innerText()).includes('Provider: Fake'), 'Do not send real device notifications.');
  const title = `Inbox UI ${Date.now()}`;
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Message', { exact: true }).fill('Shared inbox verification.');
  await page.getByRole('button', { name: 'Queue message', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Message queued. ID:' })).toBeVisible();
  await page.getByRole('link', { name: 'Notifications', exact: true }).click();
  const message = page.locator('article').filter({ hasText: title });
  await expect(message.getByText('Unread', { exact: true })).toBeVisible();
  await message.getByRole('button', { name: 'Mark as read', exact: true }).click();
  await expect(message.getByText('Read', { exact: true })).toBeVisible();
  await expect(message.getByRole('button', { name: 'Mark as read', exact: true })).toHaveCount(0);
});

test('push-open link redirects to inbox even when delivery is unavailable', async ({ app, page }) => {
  await page.goto(`/notifications/open/${randomUUID()}`);
  await expect(page).toHaveURL(/\/notifications$/);
  await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
});
