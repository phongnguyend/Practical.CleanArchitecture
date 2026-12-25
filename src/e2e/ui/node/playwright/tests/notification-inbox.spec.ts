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

test('date dividers count messages on the current page in history and inbox', async ({ app, page }) => {
  await app.open('Admin');
  await page.getByRole('link', { name: 'In-App', exact: true }).click();
  for (const view of ['history', 'inbox']) {
    if (view === 'inbox') {
      await app.nav.getByRole('link', { name: 'Notifications', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Saved messages', exact: true })).toBeVisible();
    }
    const main = page.getByRole('main');
    const dates = main.locator('.message-date');
    const empty = main.getByText(/^No (saved )?notifications yet\.$/);
    await expect(dates.first().or(empty)).toBeVisible();
    if (await empty.isVisible()) {
      await expect(dates).toHaveCount(0);
      continue;
    }
    const cards = main.locator('article');
    const styles = await cards.evaluateAll(nodes => nodes.map(node => {
      const style = getComputedStyle(node);
      return {
        unread: node.querySelector('.badge')?.textContent?.trim() === 'Unread' || /^Unread\b/.test(node.lastElementChild?.textContent?.trim() ?? ''),
        background: style.backgroundColor,
        outline: style.borderLeftColor === style.borderRightColor && style.borderLeftWidth === style.borderRightWidth,
      };
    }));
    expect(styles.every(card => card.outline)).toBe(true);
    const unread = styles.find(card => card.unread);
    const read = styles.find(card => !card.unread);
    if (read && unread) {
      expect(unread.background).not.toBe(read.background);
    }
    const labels = await dates.locator('.message-day').allTextContents();
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels).not.toContain('Unknown date');
    for (const date of await dates.all()) {
      const count = await date.evaluate(header => {
        let total = 0;
        for (let next = header.nextElementSibling; next?.matches('article'); next = next.nextElementSibling) {
          total++;
        }
        return total;
      });
      expect(count).toBeGreaterThan(0);
      await expect(date.locator('.message-count')).toHaveText(String(count));
    }
  }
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
  const queued = page.locator('main article').filter({ hasText: title });
  await expect(queued).toContainText('Unread');
  const date = queued.locator('xpath=preceding-sibling::h3[contains(@class,"message-date")][1]');
  await expect(date).toBeVisible();
  const day = await date.locator('.message-day').innerText();
  await expect(date.locator('.message-count')).toHaveText(/^[1-9]\d*$/);
  expect(day.trim()).not.toBe('');
  expect(day).not.toContain('Unknown date');
  await app.nav.getByRole('link', { name: 'Notifications', exact: true }).click();
  const message = page.locator('main article').filter({ hasText: title });
  await expect(message.locator('xpath=preceding-sibling::h3[contains(@class,"message-date")][1]').locator('.message-day')).toHaveText(day);
  const unreadColor = await message.evaluate(node => getComputedStyle(node).backgroundColor);
  await message.getByRole('button', { name: 'Mark as read' }).click();
  await expect(message.getByText('Read', { exact: true })).toBeVisible();
  await expect(message).not.toHaveCSS('background-color', unreadColor);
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
