import { readFileSync } from 'node:fs';
import { test, expect } from '../support/fixtures.js';

test.beforeEach(async ({ app, page }) => {
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Admin', exact: true }).click();
  await page.getByRole('link', { name: 'Media', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/playgrounds\/media$/);
  await expect(page.getByRole('region', { name: 'Media playground' })).toBeVisible();
});

test('Media tools fit a narrow screen without overlapping', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const tools = page.getByRole('region', { name: 'Media playground' }).getByRole('button');
  await expect(tools).toHaveCount(6);
  const bounds = await tools.evaluateAll(buttons => buttons.map(button => button.getBoundingClientRect().toJSON()));
  for (const [index, rect] of bounds.entries()) {
    expect(rect.left).toBeGreaterThanOrEqual(0);
    expect(rect.right).toBeLessThanOrEqual(375);
    expect(rect.height).toBeGreaterThanOrEqual(44);
    if (index > 0) {
      expect(rect.top).toBeGreaterThanOrEqual(bounds[index - 1].bottom);
    }
  }
});

test('Media tools, signature editing and preview', async ({ page }) => {
  const media = page.getByRole('region', { name: 'Media playground' });
  for (const name of ['Take picture', 'Record voice', 'Record video', 'Record screen', 'Scan QR']) {
    await media.getByRole('button', { name, exact: true }).click();
    await expect(media.getByRole('heading', { name })).toBeVisible();
    await media.getByRole('button', { name: 'Back to Media' }).click();
  }
  await media.getByRole('button', { name: 'Draw signature' }).click();
  const preview = media.getByRole('button', { name: 'Preview' });
  await expect(preview).toBeDisabled();
  const pad = media.getByLabel('Signature pad');
  await pad.scrollIntoViewIfNeeded();
  const bounds = await pad.boundingBox();
  if (!bounds) {
    throw new Error('Signature pad is missing');
  }
  const draw = async () => {
    await page.mouse.move(bounds.x + 20, bounds.y + 40);
    await page.mouse.down();
    await page.mouse.move(bounds.x + 100, bounds.y + 20, { steps: 8 });
    await page.mouse.up();
  };
  await draw();
  await expect(preview).toBeEnabled();
  await media.getByRole('button', { name: 'Undo' }).click();
  await expect(preview).toBeDisabled();
  await draw();
  await preview.click();
  await expect(media.getByRole('img', { name: 'Preview' })).toBeVisible();
  await expect(media.getByRole('link', { name: 'Download' })).toHaveAttribute('download', 'signature.png');
  await media.getByRole('button', { name: 'Start over' }).click();
  await expect(preview).toBeDisabled();
});

test('Photo, voice, video and screen recordings use local previews and release tracks', async ({ page }) => {
  // Never ask the machine running the suite to record a real microphone or desktop.
  await page.evaluate(() => {
    const tracks: MediaStreamTrack[] = [];
    function stream(options: MediaStreamConstraints) {
      const capture = new MediaStream();
      if (options.video) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d')!;
        const [track] = canvas.captureStream(12).getVideoTracks();
        const draw = () => {
          ctx.fillStyle = 'navy';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.fillStyle = 'white';
          ctx.fillText(String(performance.now()), 10, 30);
          if (track.readyState === 'live') {
            requestAnimationFrame(draw);
          }
        };
        draw();
        capture.addTrack(track);
      }
      if (options.audio) {
        const audio = new AudioContext();
        const output = audio.createMediaStreamDestination();
        const tone = audio.createOscillator();
        tone.connect(output);
        tone.start();
        const [track] = output.stream.getAudioTracks();
        const check = setInterval(() => {
          if (track.readyState === 'ended') {
            clearInterval(check);
            void audio.close();
          }
        }, 100);
        capture.addTrack(track);
      }
      tracks.push(...capture.getTracks());
      return Promise.resolve(capture);
    }
    Object.defineProperties(navigator.mediaDevices, {
      getUserMedia: { value: stream, configurable: true },
      getDisplayMedia: { value: stream, configurable: true },
    });
    Object.defineProperty(window, 'captureTracks', { value: tracks });
  });
  const media = page.getByRole('region', { name: 'Media playground' });
  const click = (name: string) => media.getByRole('button', { name, exact: true }).click();
  for (const tool of ['Take picture', 'Record voice', 'Record video', 'Record screen']) {
    await click(tool);
    if (tool === 'Record screen') {
      await click('Choose screen');
    } else if (tool !== 'Record voice') {
      await click('Start camera');
    }
    if (tool === 'Take picture') {
      await click('Capture');
    } else {
      await click('Start recording');
      await expect(media.getByRole('status')).toContainText(/\d+ \/ 180 s/);
      await click('Stop recording');
    }
    await expect(media.getByRole('link', { name: 'Download' })).toBeVisible();
    await expect(media.locator('audio,video,img')).toHaveAttribute('src', /^blob:/);
    expect(await page.evaluate(() => (window as unknown as Window & { captureTracks: MediaStreamTrack[] })
      .captureTracks.every(track => track.readyState === 'ended'))).toBe(true);
    await click('Back to Media');
  }
});

test('Scan a QR code and stop the camera on a match', async ({ page }) => {
  const media = page.getByRole('region', { name: 'Media playground' });
  await page.evaluate(async data => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 240;
    const stream = canvas.captureStream(10);
    const [track] = stream.getVideoTracks();
    function draw() {
      canvas.getContext('2d')!.drawImage(image, 0, 0);
      if (track.readyState === 'live') {
        requestAnimationFrame(draw);
      }
    }
    draw();
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: async () => stream, configurable: true });
    Object.defineProperty(window, 'qrTrack', { value: track });
  }, readFileSync(new URL('../fixtures/media-qr.png', import.meta.url)).toString('base64'));
  await media.getByRole('button', { name: 'Scan QR' }).click();
  await media.getByRole('button', { name: 'Start camera' }).click();
  await expect(media.getByText('sample QR text')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as Window & { qrTrack: MediaStreamTrack }).qrTrack.readyState)).toBe('ended');
});
