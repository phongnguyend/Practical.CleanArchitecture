import { test, expect, json } from '../support/fixtures.js';

test('Web Push status, queue visibility and invalid messages', async ({ api }) => {
  const status = await json<{ enabled: boolean; publicKey: string }>(await api.get('notifications/webpush/status'));
  expect(typeof status.enabled).toBe('boolean');
  expect(status).not.toHaveProperty('privateKey');
  if (!status.enabled) {
    expect(status.publicKey).toBe('');
  }
  const queue = await json<{ provider: string; items: unknown[] }>(await api.get('notifications/playgrounds/webpush'));
  expect(['Fake', 'Vapid']).toContain(queue.provider);
  expect(Array.isArray(queue.items)).toBe(true);
  for (const data of [
    { title: '', body: 'Validation only', section: 'home' },
    { title: 'Validation only', body: '', section: 'home' },
    { title: 'Validation only', body: 'Do not send', section: 'https://example.com' },
  ]) {
    expect((await api.post('notifications/playgrounds/webpush', { data })).status()).toBe(400);
  }
  const registration = await api.post(`notifications/webpush/subscriptions`, {
    data: { endpoint: 'http://localhost/internal', p256dh: 'invalid', auth: 'invalid' },
  });
  expect(registration.status()).toBe(status.enabled ? 400 : 503);
  const mobileStatus = await json<{ enabled: boolean }>(await api.get('notifications/status'));
  const device = await api.post('notifications/devices', { data: { app: 'Unknown', platform: 'android', token: '' } });
  expect(device.status()).toBe(mobileStatus.enabled ? 400 : 503);
});
