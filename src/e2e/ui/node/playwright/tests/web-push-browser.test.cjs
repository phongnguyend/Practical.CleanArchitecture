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
    assert.equal(shown.options.data.url, 'https://app.example/notifications');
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
    assert.equal(navigated, 'https://app.example/notifications');
    assert.equal(focused, true);
  });
}

for (const app of ['angular', 'reactjs', 'bff/reactjs', 'vuejs', 'nextjs', 'blazor/ClassifiedAds.Blazor.Modules']) {
  const source = fs.readFileSync(path.join(uiRoot, app, app.startsWith('blazor/') ? 'wwwroot/web-push.js' : 'src/web-push.ts'), 'utf8');
  const script = stripTypeScriptTypes(source.replaceAll('import.meta.env.BASE_URL', JSON.stringify('/'))).replaceAll('export ', '') + '\nObject.assign(exports, { supported, prepare, subscribe, saveRegistration, stopBrowserPush });';
  test(`${app}: registration stores only the server-returned ID and reuses browser subscriptions`, async () => {
    const exports = {};
    const stored = new Map();
    const subscription = { toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/example', keys: { p256dh: 'key', auth: 'auth' } }) };
    vm.runInNewContext(script, {
      exports, URL, Uint8Array, atob,
      document: { baseURI: 'https://app.example/', querySelector: () => null },
      window: { location: { origin: 'https://app.example' }, isSecureContext: true, PushManager: {}, Notification: {} },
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
  for (const base of ['/', '/classifiedads/']) {
    test(`${app}: nested playground registers the worker at application base ${base}`, async () => {
      const exports = {};
      const calls = [];
      const baseURL = `https://app.example${base}`;
      const sourceForBase = source.replaceAll('import.meta.env.BASE_URL', JSON.stringify(base));
      const nestedScript = stripTypeScriptTypes(sourceForBase).replaceAll('export ', '') + '\nObject.assign(exports, { prepare });';
      const registration = { pushManager: { getSubscription: async () => null } };
      vm.runInNewContext(nestedScript, {
        exports, URL,
        document: {
          baseURI: app === 'angular' || app.startsWith('blazor/') ? baseURL : `${baseURL}admin/playgrounds/notification/web-push`,
          querySelector: () => base === '/' ? null : { href: baseURL },
        },
        window: { location: { origin: 'https://app.example' }, isSecureContext: true, PushManager: {}, Notification: {} },
        Notification: { permission: 'default' },
        navigator: { serviceWorker: {
          register: async (url, options) => {
            calls.push([url, options.scope]);
            return registration;
          },
          getRegistration: async scope => {
            assert.equal(scope, `${baseURL}web-push/`);
            return registration;
          },
        } },
      });
      assert.equal(await exports.prepare(), 'Browser notifications are not enabled on this device.');
      assert.deepEqual(calls, [[`${baseURL}web-push/sw.js`, `${baseURL}web-push/`]]);
    });
  }
  test(`${app}: denied permission creates no subscription`, async () => {
    const exports = {};
    vm.runInNewContext(script, {
      exports, URL,
      document: { baseURI: 'https://app.example/', querySelector: () => null },
      window: { location: { origin: 'https://app.example' }, isSecureContext: true, PushManager: {}, Notification: {} },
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
      document: { baseURI: 'https://app.example/', querySelector: () => null },
      window: { location: { origin: 'https://app.example' }, isSecureContext: true, PushManager: {}, Notification: {} },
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

for (const app of apps) {
  test(`${app}: clicking a popup opens the delivery acknowledgement route`, async () => {
    const publicDir = app === 'angular' ? 'src' : app.startsWith('blazor/') ? 'wwwroot' : 'public';
    const script = fs.readFileSync(path.join(uiRoot, app, publicDir, 'web-push/sw.js'), 'utf8');
    const handlers = {};
    const calls = [];
    let work;
    const id = '11111111-1111-4111-8111-111111111111';
    vm.runInNewContext(script, {
      URL, Response,
      self: {
        location: { origin: 'https://app.example' },
        addEventListener: (name, handler) => { handlers[name] = handler; },
        clients: { matchAll: async () => [], openWindow: async url => calls.push(['open', url]) },
      },
    });
    handlers.notificationclick({ notification: { close() {}, data: { deliveryId: id } }, waitUntil: value => { work = value; } });
    await work;
    assert.deepEqual(calls, [['open', `https://app.example/notifications/open/${id}`]]);
  });
}
