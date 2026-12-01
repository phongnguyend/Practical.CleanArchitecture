const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { stripTypeScriptTypes } = require('node:module');

const uiRoot = path.resolve(__dirname, '../../../../../UIs');
const apps = ['angular', 'reactjs', 'bff/reactjs', 'vuejs', 'nextjs', 'blazor/ClassifiedAds.BlazorServerSide', 'blazor/ClassifiedAds.BlazorWebAssembly'];
for (const app of apps) {
  const publicDir = app === 'angular' ? 'src' : app.startsWith('blazor/') ? 'wwwroot' : 'public';
  const script = fs.readFileSync(path.join(uiRoot, app, publicDir, 'web-push/sw.js'), 'utf8');
  test(`${app}: push displays a notification and rejects external destinations`, async () => {
    const handlers = {};
    let shown;
    let pending;
    vm.runInNewContext(script, {
      URL,
      self: {
        location: { origin: 'https://app.example' },
        addEventListener: (name, handler) => { handlers[name] = handler; },
        registration: { showNotification: async (title, options) => { shown = { title, options }; } },
      },
    });
    handlers.push({
      data: { json: () => ({ title: 'Configuration changed', body: 'Example', url: 'https://evil.example', notificationId: 'message-1' }) },
      waitUntil: promise => { pending = promise; },
    });
    await pending;
    assert.equal(shown.title, 'Configuration changed');
    assert.equal(shown.options.tag, 'message-1');
    assert.equal(shown.options.data.url, 'https://app.example/home');
  });
  test(`${app}: notification click focuses an existing app window`, async () => {
    const handlers = {};
    let pending;
    let navigated;
    let focused = false;
    vm.runInNewContext(script, {
      URL,
      self: {
        location: { origin: 'https://app.example' },
        addEventListener: (name, handler) => { handlers[name] = handler; },
        clients: {
          matchAll: async () => [{ url: 'https://app.example/home', navigate: async url => { navigated = url; }, focus: async () => { focused = true; } }],
          openWindow: () => { assert.fail('Should reuse the app window'); },
        },
      },
    });
    handlers.notificationclick({ notification: { close() {}, data: { url: 'https://app.example/configurationgroups' } }, waitUntil: promise => { pending = promise; } });
    await pending;
    assert.equal(navigated, 'https://app.example/configurationgroups');
    assert.equal(focused, true);
  });
}

for (const app of ['angular', 'reactjs', 'bff/reactjs', 'vuejs', 'nextjs']) {
  const source = fs.readFileSync(path.join(uiRoot, app, 'src/web-push.ts'), 'utf8');
  const script = stripTypeScriptTypes(source).replaceAll('export ', '') + '\nObject.assign(exports, { supported, prepare, subscribe, saveRegistration, stopBrowserPush });';
  test(`${app}: registration stores only the server-returned ID and reuses browser subscriptions`, async () => {
    const exports = {};
    const stored = new Map();
    const subscription = { toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/example', keys: { p256dh: 'key', auth: 'auth' } }) };
    vm.runInNewContext(script, {
      exports, URL, Uint8Array, atob,
      document: { baseURI: 'https://app.example/' },
      window: { isSecureContext: true, PushManager: {}, Notification: {} },
      Notification: { requestPermission: async () => 'granted' },
      localStorage: { getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value) },
      navigator: { serviceWorker: { register: async () => ({ active: true, pushManager: { getSubscription: async () => subscription } }) } },
    });
    const registration = await exports.subscribe('AQ');
    assert.equal(registration.id, undefined);
    assert.equal(registration.endpoint, 'https://fcm.googleapis.com/example');
    assert.equal(stored.size, 0);
    exports.saveRegistration('server-generated-id');
    assert.equal(stored.get('classifiedads.webpush.id'), 'server-generated-id');
  });
  test(`${app}: denied permission creates no subscription`, async () => {
    const exports = {};
    vm.runInNewContext(script, {
      exports, URL,
      document: { baseURI: 'https://app.example/' },
      window: { isSecureContext: true, PushManager: {}, Notification: {} },
      navigator: { serviceWorker: { register: () => { assert.fail('Permission is required first'); } } },
      Notification: { requestPermission: async () => 'denied' },
    });
    await assert.rejects(exports.subscribe('unused'), /permission was not granted/);
  });
  test(`${app}: logout revokes subscription and closes notifications`, async () => {
    const exports = {};
    const calls = [];
    vm.runInNewContext(script, {
      exports, URL,
      document: { baseURI: 'https://app.example/' },
      window: { isSecureContext: true, PushManager: {}, Notification: {} },
      localStorage: { getItem: () => 'subscription-id', removeItem: () => { calls.push('removed'); } },
      navigator: { serviceWorker: { getRegistration: async () => ({
        pushManager: { getSubscription: async () => ({ unsubscribe: async () => { calls.push('unsubscribed'); return true; } }) },
        getNotifications: async () => [{ close: () => { calls.push('closed'); } }],
      }) } },
    });
    assert.equal(await exports.stopBrowserPush(), 'subscription-id');
    assert.deepEqual(calls, ['unsubscribed', 'closed', 'removed']);
  });
}
