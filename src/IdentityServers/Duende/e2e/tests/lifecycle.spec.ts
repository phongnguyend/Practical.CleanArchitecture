import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { signIn } from './sign-in.js';

test.skip(process.env.E2E_IDENTITY_WRITES !== '1', 'Enable temporary role and scope changes in a development database.');

function record(page: Page, name: string) {
  return page.locator('tbody tr').filter({ has: page.getByRole('cell', { name, exact: true }) });
}

async function remove(page: Page, path: string, name: string) {
  await page.goto(path);
  await expect(page.getByRole('searchbox')).toBeVisible();
  const row = record(page, name);
  if (await row.count() === 0) {
    return;
  }
  await row.getByRole('link', { name: 'Delete', exact: true }).click();
  await expect(page.locator('.confirmation strong')).toHaveText(name);
  await page.getByRole('button', { name: /^Delete / }).click();
  await expect(page.getByRole('searchbox')).toBeVisible();
  await expect(record(page, name)).toHaveCount(0);
}

test('create, rename and delete an unassigned role', async ({ page }) => {
  await signIn(page);
  const name = 'PortalTest-' + randomUUID();
  const renamed = name + '-edited';
  try {
    await page.goto('/Role');
    await page.getByRole('link', { name: 'Add role' }).click();
    await page.getByLabel('Role name').fill(name);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('heading', { name: 'Edit role' })).toBeVisible();
    await page.getByLabel('Role name').fill(renamed);
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('link', { name: 'Back to roles' }).click();
    await expect(record(page, name)).toHaveCount(0);
    await expect(record(page, renamed)).toBeVisible();
    await record(page, renamed).getByRole('link', { name: 'Users' }).click();
    await expect(page.getByText('No users assigned.')).toBeVisible();
  } finally {
    await remove(page, '/Role', renamed);
    await remove(page, '/Role', name);
  }
});

test('create, update, reload and delete a temporary API scope', async ({ page }) => {
  await signIn(page);
  const name = 'portal.test.' + randomUUID();
  const path = '/ApiScope';
  try {
    await page.goto(path);
    await page.getByRole('link', { name: 'Add API scope' }).click();
    await page.locator('#Name').fill(name);
    await page.getByLabel('Display name').fill('Temporary scope');
    await page.getByLabel('User claims').fill('name, email, name');
    await page.getByRole('button', { name: /^Save/ }).click();
    const row = record(page, name);
    await expect(row).toContainText('Temporary scope');
    await row.getByRole('link', { name: 'Edit' }).click();
    await page.getByLabel('Display name').fill('Edited scope');
    await page.getByLabel('Enabled').uncheck();
    await page.getByLabel('User claims').fill('email');
    await page.getByRole('button', { name: /^Save/ }).click();
    await expect(row).toContainText('Edited scope');
    await page.reload();
    await row.getByRole('link', { name: 'Edit' }).click();
    await expect(page.getByLabel('Display name')).toHaveValue('Edited scope');
    await expect(page.getByLabel('Enabled')).not.toBeChecked();
    await expect(page.getByLabel('User claims')).toHaveValue('email');
  } finally {
    await remove(page, path, name);
  }
});
