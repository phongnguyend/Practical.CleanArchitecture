import { test, expect } from '../support/fixtures.js';

const configuredMaps = 'Switch configured maps while preserving the viewport and zoom';

test.beforeEach(async ({ app, page }, testInfo) => {
  const config = testInfo.title === configuredMaps ? {
    googleMapsUrl: 'https://maps.example.test/google',
    azureMapsUrl: 'https://maps.example.test/azure',
  } : {};
  await page.route('**/map-providers.json', route => route.fulfill({ json: config }));
  const image = { contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>' };
  await page.route('https://tile.openstreetmap.org/**', route => route.fulfill(image));
  await page.route('https://maps.example.test/**', route => route.fulfill(image));
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Admin', exact: true }).click();
  await page.getByRole('link', { name: 'Location', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/playgrounds\/location$/);
  await expect(page.getByRole('heading', { name: 'Location', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open in Maps' })).toBeHidden();
});

test('Find a position and open only the selected coordinates in Maps', async ({ context, page }) => {
  await context.grantPermissions(['geolocation'], { origin: new URL(page.url()).origin });
  await context.setGeolocation({ latitude: -33.8568, longitude: 151.2153, accuracy: 12 });
  const map = page.getByRole('link', { name: 'Open in Maps' });
  await page.getByRole('button', { name: 'Find my location' }).click();
  await expect(page.getByText('Coordinates: -33.856800,151.215300 - Accuracy: 12 m')).toBeVisible();
  const url = 'https://www.google.com/maps/search/?api=1&query=-33.856800%2C151.215300';
  await expect(map).toHaveAttribute('href', url);
  await expect(page.getByRole('region', { name: 'Location map' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Map provider' })).toBeHidden();
  // Exercise the handoff without contacting a map provider.
  await context.route('https://www.google.com/maps/**', route => route.fulfill({ body: 'Map preview' }));
  const opened = context.waitForEvent('page');
  await map.click();
  const tab = await opened;
  await expect(tab).toHaveURL(url);
  await tab.close();
});

test('Map controls stay within a narrow screen', async ({ context, page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await context.grantPermissions(['geolocation'], { origin: new URL(page.url()).origin });
  await context.setGeolocation({ latitude: -33.8568, longitude: 151.2153, accuracy: 12 });
  await page.getByRole('button', { name: 'Find my location' }).click();
  const region = page.getByRole('region', { name: 'Location map' });
  await expect(region).toBeVisible();
  const map = (await region.boundingBox())!;
  for (const name of ['Zoom out', 'Recenter', 'Zoom in', 'Maximize map', 'Find my location', 'Open in Maps']) {
    const control = page.getByRole(name === 'Open in Maps' ? 'link' : 'button', { name, exact: true });
    await expect(control).toBeVisible();
    const box = (await control.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(map.x);
    expect(box.y).toBeGreaterThanOrEqual(map.y);
    expect(box.x + box.width).toBeLessThanOrEqual(map.x + map.width);
    expect(box.y + box.height).toBeLessThanOrEqual(map.y + map.height);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole('button', { name: 'Maximize map' }).click();
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(page.getByText('Zoom 16', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Restore map' }).click();
  await expect(page.getByText('Zoom 16', { exact: true })).toBeVisible();
});

test('Denied access shows a retry and removes the previous map link', async ({ page }) => {
  await page.evaluate(() => {
    let attempts = 0;
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition(success: PositionCallback, fail: PositionErrorCallback) {
          attempts++;
          if (attempts === 2) {
            fail({ code: 1 } as GeolocationPositionError);
          } else {
            success({ coords: { latitude: 0, longitude: 0, accuracy: 5 } } as GeolocationPosition);
          }
        },
      },
    });
  });
  const find = page.getByRole('button', { name: 'Find my location' });
  const map = page.getByRole('link', { name: 'Open in Maps' });
  await find.click();
  await expect(map).toBeVisible();
  await find.click();
  await expect(page.getByText('Allow location access in your browser and try again.')).toBeVisible();
  await expect(map).toBeHidden();
  await expect(page.getByRole('region', { name: 'Location map' })).toBeHidden();
  await find.click();
  await expect(map).toBeVisible();
});

test(configuredMaps, async ({ page, context }) => {
  await context.grantPermissions(['geolocation'], { origin: new URL(page.url()).origin });
  await context.setGeolocation({ latitude: -33.8568, longitude: 151.2153, accuracy: 12 });
  await page.getByRole('button', { name: 'Find my location' }).click();
  const picker = page.getByRole('combobox', { name: 'Map provider' });
  const region = page.getByRole('region', { name: 'Location map' });
  const image = region.locator('img').first();
  await expect(picker.locator('option')).toHaveText(['OpenStreetMap', 'Google Maps', 'Azure Maps']);
  await expect(image).toHaveAttribute('src', /tile\.openstreetmap\.org\/15\//);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await region.scrollIntoViewIfNeeded();
  const bounds = (await region.boundingBox())!;
  await page.mouse.move(bounds.x + 150, bounds.y + 100);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 100, bounds.y + 80);
  await page.mouse.up();
  await picker.selectOption({ label: 'Google Maps' });
  await expect(image).toHaveAttribute('src', /maps\.example\.test\/google/);
  const google = new URL(await image.getAttribute('src') as string);
  expect(google.searchParams.get('zoom')).toBe('16');
  const center = google.searchParams.get('center')!;
  expect(center).not.toBe('-33.856800,151.215300');
  await picker.selectOption({ label: 'Azure Maps' });
  const azure = new URL(await image.getAttribute('src') as string);
  expect(azure.pathname).toBe('/azure');
  expect(azure.searchParams.get('center')).toBe(center.split(',').reverse().join(','));
  await page.getByRole('button', { name: 'Recenter' }).click();
  await expect(image).toHaveAttribute('src', /center=151.215300%2C-33.856800/);
  await picker.selectOption({ label: 'OpenStreetMap' });
  await expect(image).toHaveAttribute('src', /tile\.openstreetmap\.org\/15\//);
});

test('Failed tiles show one retry and recover without requesting another position', async ({ page, context }) => {
  let offline = true;
  await page.route('https://tile.openstreetmap.org/**', route => offline ? route.abort('namenotresolved') : route.fallback());
  await context.grantPermissions(['geolocation'], { origin: new URL(page.url()).origin });
  await context.setGeolocation({ latitude: 51.5, longitude: -0.12, accuracy: 15 });
  await page.getByRole('button', { name: 'Find my location' }).click();
  const region = page.getByRole('region', { name: 'Location map' });
  const retry = page.getByRole('button', { name: 'Retry map' });
  await expect(retry).toBeVisible();
  await expect(region.locator('img')).toHaveCount(0);
  await expect(page.getByText(/Could not load tiles/)).toHaveCount(1);
  offline = false;
  await retry.click();
  await expect(region.locator('img').first()).toBeVisible();
  await expect(retry).toBeHidden();
  await expect(page.getByText('Center: 51.500000, -0.120000')).toBeVisible();
});

test('Dragging moves the marker with the map and recenter restores the original fix', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'], { origin: new URL(page.url()).origin });
  await context.setGeolocation({ latitude: 0, longitude: 179.9999, accuracy: 5 });
  await page.getByRole('button', { name: 'Find my location' }).click();
  const region = page.getByRole('region', { name: 'Location map' });
  await region.scrollIntoViewIfNeeded();
  const marker = region.locator('[data-marker]');
  await expect(marker).toBeVisible();
  const offset = () => marker.evaluate(element => {
    const pin = element.getBoundingClientRect();
    const map = element.parentElement!.getBoundingClientRect();
    return [
      Math.round(pin.left + pin.width / 2 - map.left - map.width / 2),
      Math.round(pin.top + pin.height / 2 - map.top - map.height / 2),
    ];
  });
  const bounds = (await region.boundingBox())!;
  const x = bounds.x + bounds.width / 2;
  const y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 60, y + 32, { steps: 5 });
  await expect.poll(offset).toEqual([-60, 32]);
  await page.mouse.up();
  await region.click({ position: { x: 25, y: 50 } });
  await expect.poll(offset).toEqual([-60, 32]);
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect.poll(offset).toEqual([-120, 64]);
  await page.getByRole('button', { name: 'Recenter' }).click();
  await expect(page.locator('location-map [data-zoom]')).toHaveText('Zoom 15');
  await expect.poll(async () => Math.hypot(...await offset())).toBeLessThan(1);
  await expect(page.getByText('Center: 0.000000, 179.999900')).toBeVisible();
});

test('Maximize and restore the map without moving the device marker on click', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'], { origin: new URL(page.url()).origin });
  await context.setGeolocation({ latitude: 51.5, longitude: -0.12, accuracy: 15 });
  await page.getByRole('button', { name: 'Find my location' }).click();
  const map = page.getByRole('region', { name: 'Location map' });
  const maximize = page.getByRole('button', { name: 'Maximize map' });
  const dialog = page.getByRole('dialog', { name: 'Maximized map' });
  await page.getByRole('button', { name: 'Zoom in' }).click();
  const center = page.locator('location-map output');
  const originalCenter = await center.innerText();
  const marker = map.locator('[data-marker]');
  // Clicking can scroll the page. Compare the marker with its map in the same frame.
  const pinPosition = () => marker.evaluate(node => {
    const pin = node.getBoundingClientRect();
    const viewport = node.closest('[role="region"]')!.getBoundingClientRect();
    return { x: pin.x - viewport.x, y: pin.y - viewport.y, width: pin.width, height: pin.height };
  });
  const originalPin = await pinPosition();
  const tile = await map.locator('img').first().elementHandle();
  await map.click({ position: { x: 60, y: 75 } });
  await expect(center).toHaveText(originalCenter);
  const afterClick = await pinPosition();
  expect(afterClick.x).toBeCloseTo(originalPin.x, 1);
  expect(afterClick.y).toBeCloseTo(originalPin.y, 1);
  expect(afterClick.width).toBe(originalPin.width);
  expect(afterClick.height).toBe(originalPin.height);
  expect(await tile!.evaluate(image => image.isConnected)).toBe(true);
  const initial = (await map.boundingBox())!;
  await maximize.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-zoom]')).toHaveText('Zoom 16');
  await expect.poll(async () => (await map.boundingBox())!.height).toBeGreaterThan(initial.height);
  await map.click({ position: { x: 100, y: 120 } });
  await expect(center).toHaveText(originalCenter);
  const full = (await map.boundingBox())!;
  const pin = (await marker.boundingBox())!;
  expect(Math.abs(pin.x + pin.width / 2 - full.x - full.width / 2)).toBeLessThan(1);
  expect(Math.abs(pin.y + pin.height / 2 - full.y - full.height / 2)).toBeLessThan(1);
  await expect(dialog.locator('img').first()).toHaveAttribute('src', /openstreetmap\.org\/16\//);
  await dialog.getByRole('button', { name: 'Restore map' }).click();
  await expect(maximize).toBeFocused();
  await expect.poll(async () => (await map.boundingBox())!.height).toBeCloseTo(initial.height, 1);
  await maximize.click();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(maximize).toBeFocused();
  await expect(marker).toBeVisible();
  await expect(center).toHaveText(originalCenter);
});

test('Mouse wheel zooms around the pointer and leaves normal page scrolling available', async ({ page, context }) => {
  await context.grantPermissions(['geolocation'], { origin: new URL(page.url()).origin });
  await context.setGeolocation({ latitude: 35, longitude: 135, accuracy: 5 });
  await page.getByRole('button', { name: 'Find my location' }).click();
  const region = page.getByRole('region', { name: 'Location map' });
  const marker = region.locator('[data-marker]');
  await region.scrollIntoViewIfNeeded();
  const initial = (await marker.boundingBox())!;
  const level = page.locator('location-map [data-zoom]');
  await expect(level).toHaveText('Zoom 15');
  const scroll = await page.evaluate(() => window.scrollY);
  await page.mouse.move(initial.x + initial.width / 2 + 50, initial.y + initial.height / 2 + 30);
  await page.mouse.wheel(0, -120);
  const tile = region.locator('img').first();
  await expect(tile).toHaveAttribute('src', /openstreetmap\.org\/16\//);
  await expect(level).toHaveText('Zoom 16');
  const zoomed = (await marker.boundingBox())!;
  expect(Math.abs(zoomed.x - initial.x + 50)).toBeLessThan(1.5);
  expect(Math.abs(zoomed.y - initial.y + 30)).toBeLessThan(1.5);
  await page.mouse.wheel(0, 120);
  await expect(level).toHaveText('Zoom 15');
  await expect(tile).toHaveAttribute('src', /openstreetmap\.org\/15\//);
  await expect(page.locator('location-map output')).toHaveText('Center: 35.000000, 135.000000');
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  const heading = page.getByRole('heading', { name: 'Location', exact: true });
  expect(await heading.evaluate(node => node.dispatchEvent(
    new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 120 })
  ))).toBe(true);
});
