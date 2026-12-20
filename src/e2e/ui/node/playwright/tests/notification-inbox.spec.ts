import { randomUUID } from 'node:crypto';
import { test, expect } from '../support/fixtures.js';

test('unread badge stays inside the bell and clear of the theme switcher', async ({ app, page }) => {
  const bell = app.nav.getByRole('link', { name: 'Notifications', exact: true });
  const badge = bell.locator('.badge');
  const icon = bell.locator('svg, .action-icon');
  const theme = page.getByLabel(/Choose appearance/);
  await expect(badge, 'Use a test account with unread inbox messages').toBeVisible();
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.mouse.move(0, 0);
    const frame = await theme.evaluate(element => {
      const style = getComputedStyle(element);
      return { color: style.borderTopColor, radius: style.borderTopRightRadius, background: style.backgroundColor };
    });
    await expect(bell).toHaveCSS('border-top-color', frame.color);
    await expect(bell).toHaveCSS('border-top-right-radius', frame.radius);
    await expect(bell).toHaveCSS('background-color', frame.background);
    const bellBounds = await bell.boundingBox();
    const badgeBounds = await badge.boundingBox();
    const themeBounds = await theme.boundingBox();
    expect(bellBounds).not.toBeNull();
    expect(badgeBounds).not.toBeNull();
    expect(badgeBounds!.height).toBeLessThanOrEqual(13);
    expect(badgeBounds!.width).toBeLessThanOrEqual(28);
    expect(themeBounds).not.toBeNull();
    expect(bellBounds!.width).toBeCloseTo(themeBounds!.width, 0);
    expect(bellBounds!.height).toBeCloseTo(themeBounds!.height, 0);
    expect(badgeBounds!.x).toBeGreaterThanOrEqual(bellBounds!.x);
    expect(badgeBounds!.x + badgeBounds!.width).toBeLessThanOrEqual(bellBounds!.x + bellBounds!.width);
    expect(badgeBounds!.y).toBeGreaterThanOrEqual(bellBounds!.y);
    expect(badgeBounds!.y + badgeBounds!.height).toBeLessThanOrEqual(bellBounds!.y + bellBounds!.height);
    expect(bellBounds!.x + bellBounds!.width - badgeBounds!.x - badgeBounds!.width).toBeGreaterThanOrEqual(3);
    expect(badgeBounds!.y - bellBounds!.y).toBeGreaterThanOrEqual(3);
    await expect.poll(() => badge.evaluate(element => parseFloat(getComputedStyle(element).borderTopRightRadius)))
      .toBeGreaterThanOrEqual(badgeBounds!.height / 2);
    const iconBounds = await icon.boundingBox();
    expect(iconBounds).not.toBeNull();
    expect(iconBounds!.width).toBeGreaterThanOrEqual(15);
    expect(Math.abs(iconBounds!.x + iconBounds!.width / 2 - bellBounds!.x - bellBounds!.width / 2)).toBeLessThanOrEqual(1);
    expect(Math.abs(iconBounds!.y + iconBounds!.height / 2 - bellBounds!.y - bellBounds!.height / 2)).toBeLessThanOrEqual(1);
    expect(badgeBounds!.x + badgeBounds!.width).toBeLessThan(themeBounds!.x);
    await theme.click();
    await expect(page.getByRole('button', { name: 'Dark', exact: true })).toBeVisible();
    await theme.click();
  }
  await badge.click();
  await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
});

test('notification bell opens the shared inbox', async ({ app, page }) => {
  await app.nav.getByRole('link', { name: 'Notifications', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible();
  const title = page.getByRole('heading', { name: 'Notifications', exact: true, level: 1 });
  const header = page.locator('.card-header').filter({ has: title });
  await expect(header).toBeVisible();
  for (const property of ['font-size', 'font-weight', 'letter-spacing']) {
    const expected = await header.evaluate((node, key) => getComputedStyle(node).getPropertyValue(key), property);
    await expect(title).toHaveCSS(property, expected);
  }
  await expect(header.getByRole('button', { name: 'Refresh inbox', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Refresh inbox', exact: true }).click();
  await expect(page.getByText(/Unable to load notifications/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Previous', exact: true })).toBeDisabled();
});

const queueTest = process.env.E2E_ALLOW_WRITES === '1' ? test : test.skip;
queueTest('In-App playground saves a notification to the current inbox', async ({ app, page }) => {
  await page.goto('/admin');
  await page.getByRole('link', { name: 'In-App', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/playgrounds\/notification\/in-app$/);
  const create = page.getByRole('button', { name: 'Create notification', exact: true });
  await create.click();
  await expect(page.getByText('Title and message are required.', { exact: true })).toBeVisible();
  const title = `Inbox UI ${randomUUID()}`;
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Message', { exact: true }).fill('Inbox only');
  await create.click();
  await expect(page.getByText('Notification created.', { exact: true })).toBeVisible();
  await expect(page.locator('main article').filter({ hasText: title })).toContainText('Unread');
  await app.nav.getByRole('link', { name: 'Notifications', exact: true }).click();
  const message = page.locator('main article').filter({ hasText: title });
  await message.getByRole('button', { name: 'Mark as read' }).click();
  await expect(message.getByText('Read', { exact: true })).toBeVisible();
});

queueTest('playground message appears in inbox and can be marked read', async ({ app, page }) => {
  await page.goto('/admin/playgrounds/notification/mobile-push');
  const provider = page.getByRole('status').filter({ hasText: 'Provider:' });
  await expect(provider).toBeVisible();
  test.skip(!(await provider.innerText()).includes('Provider: Fake'), 'Do not send real device notifications.');
  const title = `Inbox UI ${Date.now()}`;
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Message', { exact: true }).fill('Shared inbox verification.');
  await page.getByRole('button', { name: 'Queue message', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Message queued. ID:' })).toBeVisible();
  await app.nav.getByRole('link', { name: 'Notifications', exact: true }).click();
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
