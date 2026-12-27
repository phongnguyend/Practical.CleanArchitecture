import { expect, test } from '@playwright/test';
import { signIn } from './sign-in.js';

const areas = ['User', 'Role', 'Client', 'ApiResource', 'ApiScope', 'IdentityResource'];

test('private directories require sign-in even when opened directly', async ({ page }) => {
  for (const area of areas) {
    await page.goto('/' + area);
    const login = new URL(page.url());
    expect(login.pathname.toLowerCase()).toBe('/account/login');
    expect(login.searchParams.get('ReturnUrl')?.toLowerCase()).toBe('/' + area.toLowerCase());
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toHaveCount(0);
  }
});

test('an ordinary account cannot see or open administration', async ({ page }) => {
  const { E2E_MEMBER_USERNAME, E2E_MEMBER_PASSWORD } = process.env;
  test.skip(!E2E_MEMBER_USERNAME || !E2E_MEMBER_PASSWORD, 'Set an ordinary member account to verify access denial.');
  await page.goto('/Account/Login');
  await page.getByLabel('Username', { exact: true }).fill(E2E_MEMBER_USERNAME!);
  await page.getByLabel('Password', { exact: true }).fill(E2E_MEMBER_PASSWORD!);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Sign out' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Administration' })).toHaveCount(0);
  for (const area of areas) {
    const response = await page.goto('/' + area);
    expect(response?.status()).toBe(403);
    await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  }
});

test('mobile menu handles keyboard dismissal, active route and page changes', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page);
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(nav).toBeHidden();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(menu).toBeFocused();
  await menu.click();
  await nav.getByRole('link', { name: 'Users', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Users', exact: true })).toBeVisible();
  await expect(nav).toBeHidden();
  await menu.click();
  await expect(nav.getByRole('link', { name: 'Users' })).toHaveAttribute('aria-current', 'page');
  await expect(nav.locator('[aria-current=page]')).toHaveCount(1);
});

test('theme preference survives reload and navigation', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/Account/Login');
  const toggle = page.getByRole('button', { name: 'Toggle dark mode' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page.locator('html')).toHaveClass(/night/);
  await toggle.click();
  await expect(page.locator('html')).not.toHaveClass(/night/);
});
