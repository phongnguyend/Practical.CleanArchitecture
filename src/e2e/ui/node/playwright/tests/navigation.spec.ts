import { test, expect } from '../support/fixtures.js';

for (const [section, resource, path] of [
  ['Products', 'products', '/products'], ['Files', 'files', '/files'], ['Users', 'users', '/users'],
  ['Roles', 'roles', '/roles'], ['Configuration Groups', 'configurationgroups', '/configurationgroups'], ['Audit Logs', 'auditlogentries/paged', '/auditlogs'],
]) {
  test(`navigate to ${section} and reload`, async ({ app, page }) => {
    await app.open(section, resource);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await app.reload(resource);
    await expect(app.nav.getByRole('link', { name: section, exact: true })).toHaveClass(/active/);
    await app.open('Home');
    await expect(page.getByRole('heading', { name: 'Phong Nguyen', exact: true })).toBeVisible();
  });
}

test('home project link has a safe external destination', async ({ app, page }) => {
  await app.open('Home');
  await expect(page.getByRole('link', { name: /Practical.CleanArchitecture/ })).toHaveAttribute('href', 'https://github.com/phongnguyend/Practical.CleanArchitecture');
});

for (const theme of ['Dark', 'Light']) {
  test(`${theme} appearance persists after reload`, async ({ app, page }) => {
    await page.getByLabel(/Choose appearance/).click();
    await page.getByRole('button', { name: theme, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme.toLowerCase());
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme.toLowerCase());
  });
}
test('System appearance follows the browser color scheme', async ({ app, page }) => {
  await page.getByLabel(/Choose appearance/).click();
  await page.getByRole('button', { name: 'System', exact: true }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('html')).toHaveAttribute('data-bs-theme', 'light');
});

test('notification hub connects and shows a toast', async ({ page }, info) => {
  test.skip(info.project.metadata.notificationHub === false, 'This application has no notification-hub client yet');
  const sockets: string[] = [];
  page.on('websocket', socket => {
    if (new URL(socket.url()).pathname === '/hubs/notification') {
      sockets.push(socket.url());
    }
  });
  await page.goto('/');
  const message = page.getByText('Connected to NotificationHub', { exact: true });
  await expect(message).toBeVisible({ timeout: 30_000 });
  if (info.project.metadata.authMode === 'cookie') {
    expect(sockets.length, 'Cookie-authenticated notifications must connect over WebSocket').toBeGreaterThan(0);
    for (const url of sockets) {
      expect(new URL(url).searchParams.has('access_token'), 'Bearer tokens must stay on the server').toBe(false);
    }
  }
  await page.getByRole('button', { name: /Dismiss.*notification/i }).first().click();
  await expect(message).toBeHidden();
});


test('home timer advances every second', async ({ app, page }) => {
  await app.open('Home');
  const timer = page.locator('.card-header').getByText(/^\s*\d{4}-\d{2}-\d{2}\s+\d{2}:\s*\d{2}:\s*\d{2}\s*$/).first();
  await expect(timer).toBeVisible();
  const initial = await timer.textContent();
  await expect.poll(() => timer.textContent()).not.toBe(initial);
});
