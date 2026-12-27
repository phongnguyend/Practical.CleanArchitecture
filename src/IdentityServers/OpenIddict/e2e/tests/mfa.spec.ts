import { expect, test } from '@playwright/test';
import { createHmac } from 'node:crypto';

const settings = '/Identity/Account/Manage/TwoFactorAuthentication';
const setup = '/Identity/Account/Manage/EnableAuthenticator';

// Generate a standard six-digit TOTP from the disposable account's manual setup key.
function authenticatorCode(key: string) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes: number[] = [];
  let bits = 0;
  let buffer = 0;
  for (const character of key.replace(/\s/g, '').toUpperCase()) {
    const index = alphabet.indexOf(character);
    if (index < 0) {
      throw new Error('Invalid setup key format');
    }
    buffer = (buffer << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >>> bits) & 255);
    }
  }
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

test('enroll a disposable authenticator, sign in, redeem a code once and disable MFA', async ({ page, context }) => {
  test.setTimeout(120_000);
  test.skip(process.env.E2E_MFA_WRITES !== '1', 'Requires a disposable MFA account.');
  const { E2E_MEMBER_USERNAME: username, E2E_MEMBER_PASSWORD: password } = process.env;
  if (!username || !password || username === process.env.E2E_USERNAME) {
    throw new Error('Configure a separate disposable member for MFA tests.');
  }

  async function login() {
    await context.clearCookies();
    await page.goto('/Account/Login?ReturnUrl=' + encodeURIComponent(settings));
    await page.getByLabel('Username', { exact: true }).fill(username!);
    await page.getByLabel('Password', { exact: true }).fill(password!);
    await page.getByRole('button', { name: 'Login', exact: true }).click();
  }

  await login();
  await page.locator('#enable-authenticator').click();
  await expect(page.locator('#qrCode canvas, #qrCode img, #qrCode table').first()).toBeAttached();
  await page.locator('summary').click();
  const key = await page.locator('kbd').innerText();
  const uri = await page.locator('#qrCode').getAttribute('data-url');
  expect(key.length > 0 && key.replace(/\s/g, '').toUpperCase() === new URL(uri!).searchParams.get('secret')).toBe(true);
  await page.reload();
  expect((await page.locator('kbd').textContent()) === key, 'Setup key must survive a reload').toBe(true);
  const currentPassword = page.getByLabel('Current password');
  await currentPassword.fill(password);
  await page.getByLabel('Six-digit code').fill(authenticatorCode(key));
  await page.getByRole('button', { name: 'Verify and enable' }).click();
  const codes = page.locator('.recovery-code');
  await expect(codes).toHaveCount(10);
  const initialCode = await codes.first().innerText();
  if (process.env.E2E_PASSWORD_CLIENT_ID && process.env.E2E_PASSWORD_CLIENT_SECRET) {
    const response = await page.request.post('/connect/token', {
      form: {
        grant_type: 'password',
        client_id: process.env.E2E_PASSWORD_CLIENT_ID,
        client_secret: process.env.E2E_PASSWORD_CLIENT_SECRET,
        username,
        password,
        scope: 'ClassifiedAds.WebAPI',
      },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toBe('invalid_grant');
  }
  await page.goto(setup);
  await expect(page).toHaveURL(new RegExp(settings + '$', 'i'));
  await expect(page.locator('#qrCode')).toHaveCount(0);
  await page.getByRole('link', { name: 'Replace recovery codes' }).click();
  await currentPassword.fill(password);
  await page.getByRole('button', { name: 'Generate recovery codes' }).click();
  await expect(codes).toHaveCount(10);
  expect((await codes.allInnerTexts()).includes(initialCode)).toBe(false);
  const recovery = await codes.first().innerText();

  await login();
  await page.getByLabel('Authenticator code').fill(authenticatorCode(key));
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByText('Remaining codes: 10')).toBeVisible();
  for (const attempt of [1, 2]) {
    await login();
    await page.getByRole('link', { name: /log in with a recovery code/i }).click();
    await page.getByLabel('Recovery Code', { exact: true }).fill(recovery);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    if (attempt === 1) {
      await expect(page.getByText('Remaining codes: 9')).toBeVisible();
    } else {
      await expect(page.getByText('Invalid recovery code entered.')).toBeVisible();
    }
  }

  await login();
  await page.getByLabel('Authenticator code').fill(authenticatorCode(key));
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await page.getByRole('link', { name: 'Reset authenticator app' }).click();
  await currentPassword.fill(password);
  await page.getByRole('button', { name: 'Reset authenticator key' }).click();
  await page.locator('summary').click();
  const replacementKey = await page.locator('kbd').innerText();
  expect(replacementKey !== key).toBe(true);
  await currentPassword.fill(password);
  await page.getByLabel('Six-digit code').fill(authenticatorCode(replacementKey));
  await page.getByRole('button', { name: 'Verify and enable' }).click();
  await expect(codes).toHaveCount(10);
  expect((await codes.allInnerTexts()).includes(recovery)).toBe(false);
  await page.getByRole('link', { name: /saved my codes/ }).click();
  await page.getByRole('link', { name: 'Disable 2FA' }).click();
  await currentPassword.fill('incorrect-' + Date.now());
  await page.getByRole('button', { name: 'Disable 2FA' }).click();
  await expect(page.getByText(/Could not verify your password/)).toBeVisible();
  await currentPassword.fill(password);
  await currentPassword.blur();
  await page.getByRole('button', { name: 'Disable 2FA' }).click();
  await expect(page.locator('#enable-authenticator')).toBeVisible();
  await login();
  await expect(page.locator('#enable-authenticator')).toBeVisible();
});
