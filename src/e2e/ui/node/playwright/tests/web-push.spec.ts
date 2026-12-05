import { test, expect } from '../support/fixtures.js';

test('Web Push playground shows browser controls and validates required fields', async ({ app, page }) => {
  await app.open('Admin');
  await expect(page).toHaveURL(/\/admin\/playgrounds\/web-push$/);
  await expect(page.getByRole('heading', { name: 'Web Push', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Playground channels' }).getByRole('link', { name: 'Web Push', exact: true })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('navigation', { name: 'Admin sections' }).getByRole('link', { name: 'Playgrounds', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/playgrounds\/web-push$/);
  await expect(page.getByRole('heading', { name: 'Web Push', exact: true })).toBeVisible();
  const settings = page.getByRole('region', { name: 'Browser notifications' });
  await expect(settings).toBeVisible();
  await expect(settings.getByRole('button', { name: 'Enable notifications', exact: true })).toBeVisible();
  await expect(settings.getByRole('button', { name: 'Disable notifications', exact: true })).toBeVisible();
  await expect(settings).not.toContainText('Unable to load');
  // A direct load of the nested route must not resolve the worker beneath /admin/playgrounds/.
  await page.reload();
  await expect(settings).toContainText(/Browser notifications are|Browser push delivery is disabled|Notifications are blocked/);
  await expect(settings).not.toContainText(/Unable to load|Could not/);
  if (!(await settings.textContent())?.includes('Browser push delivery is disabled')) {
    const registrations = await page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      return registrations.map(registration => ({
        scope: new URL(registration.scope).pathname,
        script: new URL((registration.active || registration.waiting || registration.installing)!.scriptURL).pathname,
      }));
    });
    expect(registrations).toContainEqual({ scope: '/web-push/', script: '/web-push/sw.js' });
  }
  await page.getByRole('button', { name: 'Queue message', exact: true }).click();
  await expect(page.getByText('Title and message are required.', { exact: true })).toBeVisible();
  await page.getByLabel('Title', { exact: true }).fill('Validation only');
  await page.getByRole('button', { name: 'Queue message', exact: true }).click();
  await expect(page.getByText('Title and message are required.', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Destination', { exact: true }).locator('option[value="configurationgroups"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Refresh queue', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Recent messages', exact: true })).toBeVisible();
});
