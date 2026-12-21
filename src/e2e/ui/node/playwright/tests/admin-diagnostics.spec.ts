import { test, expect } from '../support/fixtures.js';

test('Admin Diagnostics shows the latest unread count refresh and updates in place', async ({ app, page }) => {
  test.setTimeout(90_000);
  await app.open('Admin');
  const admin = page.getByRole('navigation', { name: 'Admin sections', exact: true });
  const diagnostics = admin.getByRole('link', { name: 'Diagnostics', exact: true });
  await diagnostics.click();
  await expect(page).toHaveURL(/\/admin\/diagnostics$/);
  await expect(diagnostics).toHaveAttribute('aria-current', 'page');
  const authentication = page.getByRole('region', { name: 'Authentication', exact: true });
  await expect(authentication.getByText('Access token issued at', { exact: true })).toBeVisible();
  await expect(authentication.getByText('Access token expires at', { exact: true })).toBeVisible();
  await expect(authentication.getByText(/^Refresh token( issued at)?$/)).toBeVisible();
  await expect(authentication.getByRole('button', { name: 'Reauthenticate' })).toBeEnabled();
  await expect(authentication.locator('dd').nth(1)).toHaveText(/^in \d+ (second|minute|hour|day)s?$/);
  const signalR = page.getByRole('region', { name: 'SignalR', exact: true });
  await expect(signalR.getByText('Connection status', { exact: true })).toBeVisible();
  await expect(signalR.getByRole('status')).toHaveText('Connected', { timeout: 20_000 });
  const panel = page.getByRole('region', { name: 'Notification refresh' });
  for (const section of [panel, signalR]) {
    await expect(section).toHaveCSS('border-top-style', 'solid');
  }
  await expect(panel.locator('dt')).toHaveText([
    'Last refresh status', 'Last refresh started at', 'Last refresh finished at',
  ]);
  const fields = panel.locator('dd');
  await expect(fields).toHaveCount(3);
  const started = fields.nth(1);
  const finished = fields.nth(2);
  const timestamp = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{3} UTC$/;
  await expect(panel.getByRole('status')).toHaveText('Refreshed');
  await expect(started).toHaveAttribute('title', timestamp);
  await expect(finished).toHaveAttribute('title', timestamp);
  await expect(finished).toHaveText(/^\d+ seconds? ago$/);
  for (const region of [panel, signalR]) {
    const badge = region.getByRole('status');
    await expect(badge).not.toHaveCSS('border-radius', '0px');
    await expect(badge).not.toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  }
  const viewport = await page.evaluate(() => ({ width: window.innerWidth, height: window.innerHeight }));
  await page.setViewportSize({ width: 360, height: 740 });
  for (const region of [panel, signalR]) {
    await expect(region.getByRole('status')).toBeVisible();
    expect(await region.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  }
  await page.setViewportSize(viewport);
  const first = await finished.getAttribute('title');
  await expect(finished).not.toHaveAttribute('title', first!, { timeout: 45_000 });
  await expect(finished).toHaveAttribute('title', timestamp);
  await expect(panel.getByRole('status')).toHaveText('Refreshed');
  await admin.getByRole('link', { name: 'Playgrounds', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Web Push', exact: true })).toBeVisible();
});
