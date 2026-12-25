import { test, expect } from '../support/fixtures.js';

test('Admin preserves the notification playground hierarchy when switching playground channels', async ({ app, page }) => {
  await app.open('Admin');
  const admin = page.getByRole('navigation', { name: 'Admin sections', exact: true });
  await admin.getByRole('link', { name: 'Playgrounds', exact: true }).click();
  const notifications = page.getByRole('navigation', { name: 'Playground sections', exact: true })
    .getByRole('link', { name: 'Notifications', exact: true });
  await notifications.click();
  await expect(page).toHaveURL(/\/admin\/playgrounds\/notification\/web-push$/);
  const channels = page.getByRole('navigation', { name: 'Playground channels', exact: true });
  for (const label of ['Web Push', 'Mobile Push', 'In-App', 'Email', 'SMS']) {
    await channels.getByRole('link', { name: label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/playgrounds/notification/${label.toLowerCase().replace(' ', '-')}$`));
    await expect(page.getByRole('heading', { name: label, exact: true, level: 1 })).toBeVisible();
    await expect(admin.getByRole('link', { name: 'Playgrounds', exact: true })).toHaveClass(/active/);
    await expect(notifications).toHaveAttribute('aria-current', 'page');
    await expect(notifications).toHaveClass(/active/);
    await expect(channels.getByRole('link', { name: label, exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(channels.locator('a.active')).toHaveCount(1);
    await expect(channels.getByRole('link')).toHaveCount(5);
  }
  await page.reload();
  await expect(channels.getByRole('link', { name: 'SMS', exact: true })).toHaveAttribute('aria-current', 'page');
});

test('Composer and history adapt to the available width', async ({ app, page }) => {
  await app.open('Admin');
  const channels = page.getByRole('navigation', { name: 'Playground channels' });
  await channels.getByRole('link', { name: 'In-App', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/playgrounds\/notification\/in-app$/);
  await expect(page.getByRole('heading', { name: 'In-App', exact: true, level: 1 })).toBeVisible();
  const editor = page.locator('form:has(#message-body)');
  const recent = page.getByRole('heading', { name: 'Recent messages' });
  await expect(recent).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 850 });
  await expect.poll(async () => {
    const [bounds, history] = await Promise.all([editor.boundingBox(), recent.boundingBox()]);
    return bounds !== null && history !== null && history.x > bounds.x + bounds.width;
  }).toBe(true);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect.poll(async () => {
    const [bounds, history] = await Promise.all([editor.boundingBox(), recent.boundingBox()]);
    return bounds !== null && history !== null && history.y > bounds.y + bounds.height;
  }).toBe(true);
  for (const link of await channels.getByRole('link').all()) {
    expect(await link.evaluate(node => node.getBoundingClientRect().right)).toBeLessThanOrEqual(375);
  }
});
