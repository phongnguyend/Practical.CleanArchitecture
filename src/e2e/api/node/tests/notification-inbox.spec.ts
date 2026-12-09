import { randomUUID } from 'node:crypto';
import { test, expect, json } from '../support/fixtures.js';

type Inbox = { items: { id: string; title: string; messageType: string; jsonPayload: string | null; readAt: string | null }[]; total: number; unreadCount: number };

test('notification inbox exposes user-scoped paging and unread count', async ({ api }) => {
  const inbox = await json<Inbox>(await api.get('notifications/inbox?page=1'));
  expect(inbox.items.length).toBeLessThanOrEqual(20);
  expect(inbox.total).toBeGreaterThanOrEqual(inbox.items.length);
  expect(inbox.unreadCount).toBeGreaterThanOrEqual(0);
  const count = await json<{ unreadCount: number }>(await api.get('notifications/unread-count'));
  expect(count.unreadCount).toBeGreaterThanOrEqual(0);
  expect((await api.put(`notifications/inbox/${randomUUID()}/read`)).status()).toBe(404);
  for (const channel of ['mobilepush', 'webpush']) {
    expect((await api.put(`notifications/${channel}/deliveries/${randomUUID()}/opened`)).status()).toBe(404);
  }
});

for (const channel of ['playground', 'playgrounds/webpush']) {
  test(`${channel} creates independent push and inbox messages`, async ({ api }) => {
    const queue = await json<{ provider: string }>(await api.get(`notifications/${channel}`));
    test.skip(queue.provider !== 'Fake', 'This contract test does not send real push messages.');
    const title = `Inbox contract ${randomUUID()}`;
    const queued = await json<{ id: string }>(await api.post(`notifications/${channel}`, { data: { title, body: 'Independent notification inbox verification.' } }));
    const inbox = await json<Inbox>(await api.get('notifications/inbox?page=1'));
    const message = inbox.items.find(item => item.title === title);
    expect(message).toBeDefined();
    expect(message!.id).not.toBe(queued.id);
    expect(message!.readAt).toBeNull();
    expect(message!.messageType).toBe('General');
    expect(message!.jsonPayload).toBeNull();
    expect((await api.put(`notifications/inbox/${message!.id}/read`)).status()).toBe(204);
    const read = await json<Inbox>(await api.get('notifications/inbox?page=1'));
    const readAt = read.items.find(item => item.id === message!.id)!.readAt;
    expect(readAt).not.toBeNull();
    expect((await api.put(`notifications/inbox/${message!.id}/read`)).status()).toBe(204);
    const reread = await json<Inbox>(await api.get('notifications/inbox?page=1'));
    expect(reread.items.find(item => item.id === message!.id)!.readAt).toBe(readAt);
  });
}
