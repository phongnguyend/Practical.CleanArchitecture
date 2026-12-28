import { expect } from '@playwright/test';
import { test } from '../support/browser.js';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { authFile } from '../support/environment.js';

test('sign in through Identity Server', async ({ page }, info) => {
  test.setTimeout(120_000);
  const username = process.env.E2E_USERNAME;
  const password = process.env.E2E_PASSWORD;
  if (!username || !password) {
    throw new Error('Set E2E_USERNAME and E2E_PASSWORD for a disposable development account.');
  }
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Main navigation' }), 'Base URL must serve the Classified Ads UI').toBeVisible();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Login', exact: true }).click();
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  const logout = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Logout', exact: true });
  const consent = page.locator('.page-consent');
  await expect(logout.or(consent)).toBeVisible({ timeout: 45_000 });
  if (await consent.isVisible()) {
    if (process.env.E2E_ALLOW_LOCAL_CONSENT !== '1') {
      throw new Error('Identity Server requires consent. For the local Duende test account, see E2E_ALLOW_LOCAL_CONSENT in the README.');
    }
    const clients: Record<string, string> = {
      'blazor-server': 'ClassifiedAds BlazorServerSide',
      'blazor-wasm': 'ClassifiedAds BlazorWebAssembly',
      angular: 'ClassifiedAds Angular',
      reactjs: 'ClassifiedAds React',
      nextjs: 'ClassifiedAds React',
      vuejs: 'ClassifiedAds Vue',
      'bff-reactjs': 'ReverseProxy Yarp',
    };
    const client = clients[String(info.project.metadata.app)];
    await expect(page).toHaveURL(/^https:\/\/localhost:44367\/consent\/?(?:\?|$)/i);
    await expect(consent.locator('h1')).toHaveText(`${client} is requesting your permission`);
    const allowed = new Set(['openid', 'profile', 'ClassifiedAds.WebAPI', 'offline_access']);
    const scopes = await consent.locator('input[name="Input.ScopesConsented"]').evaluateAll(
      inputs => inputs.map(input => (input as HTMLInputElement).value),
    );
    expect(scopes).toContain('ClassifiedAds.WebAPI');
    expect(scopes.filter(scope => !allowed.has(scope)), 'Unexpected consent scopes').toEqual([]);
    const remember = consent.getByRole('checkbox', { name: 'Remember My Decision' });
    if (await remember.isVisible()) {
      await remember.uncheck();
    }
    await consent.getByRole('button', { name: 'Yes, Allow', exact: true }).click();
    await expect(logout).toBeVisible({ timeout: 45_000 });
  }
  // Save the installation with the session so isolated tests reuse the same browser device.
  await expect.poll(() => page.evaluate(() =>
    Object.keys(localStorage).some(key => key.startsWith('classifiedads.installation.') && localStorage.getItem(key)),
  ), { message: 'Browser installation created after sign-in' }).toBe(true);
  const file = authFile(String(info.project.metadata.app));
  await mkdir(path.dirname(file), { recursive: true });
  await page.context().storageState({ path: file });
  if (info.project.metadata.app === 'blazor-wasm') {
    const session = await page.evaluate(() => Object.fromEntries(Object.entries(sessionStorage)));
    await writeFile(file.replace(/\.json$/, '.session.json'), JSON.stringify(session));
  }
});
