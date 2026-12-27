import { expect, test } from '@playwright/test';
import { signIn } from './sign-in.js';

test('account settings and provider-specific directories fit a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  await menu.click();
  await nav.getByRole('link', { name: 'My account' }).click();
  await expect(page.getByRole('heading', { name: 'My account', exact: true })).toBeVisible();
  const directories = ['Applications', 'Scopes', 'Authorizations'];
  for (const name of ['Users', 'Roles', ...directories]) {
    await menu.click();
    await nav.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const search = page.getByRole('searchbox');
    await search.fill('no-match-' + Date.now());
    await expect(page.locator('[data-empty]')).toBeVisible();
    await search.clear();
    if (name !== 'Authorizations') {
      await page.locator('.directory').getByRole('link', { name: /^Add / }).click();
      await expect(page.locator('main form input[name="__RequestVerificationToken"]').first()).toBeAttached();
    }
  }
});

test('membership and role validation without writing changes', async ({ page }) => {
  await signIn(page);
  await page.goto('/User');
  await page.locator('tbody').getByRole('link', { name: 'Roles', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Assigned roles' })).toBeVisible();
  await page.goto('/Role/Edit');
  await page.getByLabel('Role name').fill('   ');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('alert')).toContainText('Enter a role name');
});

test('user actions and role removal confirmation preserve membership', async ({ page }) => {
  await signIn(page);
  await page.goto('/User');
  await page.getByRole('searchbox').fill(process.env.E2E_USERNAME!);
  const user = page.locator('tbody tr:visible').first();
  await user.getByRole('link', { name: 'Edit' }).click();
  await page.getByRole('link', { name: 'External providers' }).click();
  await expect(page.getByRole('heading', { name: 'External providers' })).toBeVisible();
  await page.getByRole('link', { name: 'Back to profile' }).click();
  await page.locator('main').getByRole('link', { name: 'Roles', exact: true }).click();
  const membership = page.locator('.setting').filter({ hasText: 'Global Administrator' });
  await membership.getByRole('link', { name: 'Remove' }).click();
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(membership).toBeVisible();
});

test('search ignores action labels and restores the results and focus when cleared', async ({ page }) => {
  await signIn(page);
  await page.goto('/Role');
  const input = page.getByRole('searchbox');
  const rows = page.locator('tbody tr:visible');
  const count = await rows.count();
  expect(count).toBeGreaterThan(0);
  await input.fill('  GLOBAL administrator  ');
  await expect(rows).toHaveCount(1);
  await expect(page.locator('[data-count]')).toHaveText('1 record');
  await input.fill('Delete');
  for (const row of await rows.all()) {
    expect((await row.locator('[data-label]').allTextContents()).join(' ').toLowerCase()).toContain('delete');
  }
  await input.fill('missing-' + Date.now());
  await expect(page.locator('[data-count]')).toHaveText('0 records');
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('');
  await expect(rows).toHaveCount(count);
});

for (const area of ['Role', 'User']) {
  test(area + ' claims validate input and preserve entered values on error', async ({ page }) => {
    await signIn(page);
    await page.goto('/' + area);
    await page.locator('tbody').getByRole('link', { name: 'Claims' }).first().click();
    await expect(page.getByRole('heading', { name: area + ' claims' })).toBeVisible();
    const type = page.getByLabel('Claim type');
    await expect(page.locator('#claim-types option[value=email]')).toHaveCount(1);
    await type.fill('custom.claim');
    await page.getByLabel('Value', { exact: true }).fill('   ');
    await page.getByRole('button', { name: 'Add claim' }).click();
    await expect(page.getByRole('alert')).toContainText('Enter both a claim type and a value');
    await expect(type).toHaveValue('custom.claim');
    await page.getByRole('link', { name: 'Back to ' + area.toLowerCase() }).click();
    await expect(page.getByRole('heading', { name: 'Edit ' + area.toLowerCase() })).toBeVisible();
  });

  test(area + ' deletion identifies the target and allows cancellation', async ({ page }) => {
    await signIn(page);
    await page.goto('/' + area);
    const row = page.locator('tbody tr').first();
    const name = await row.locator('td').first().innerText();
    await row.getByRole('link', { name: 'Delete' }).click();
    await expect(page.locator('main strong')).toHaveText(name);
    await page.getByRole('link', { name: 'Cancel' }).click();
    await expect(row.locator('td').first()).toHaveText(name);
  });
}

test('filter administrator claims and cancel removing one', async ({ page }) => {
  await signIn(page);
  await page.goto('/Role');
  const row = page.locator('tbody tr').filter({ hasText: 'Global Administrator' });
  await row.getByRole('link', { name: 'Claims', exact: true }).click();
  const input = page.getByRole('searchbox', { name: 'Search claims' });
  const first = page.locator('.claim-list li:visible').first();
  const value = await first.locator('[data-label=Value]').innerText();
  await input.fill('missing-' + Date.now());
  await expect(page.locator('[data-empty]')).toBeVisible();
  await input.fill(value);
  await expect(first).toContainText(value);
  await first.getByRole('link', { name: 'Remove' }).click();
  await expect(page.locator('.confirmation')).toContainText(value);
  await page.getByRole('link', { name: 'Cancel' }).click();
  await expect(page.locator('.claim-list')).toContainText(value);
});
