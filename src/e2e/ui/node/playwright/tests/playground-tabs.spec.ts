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
