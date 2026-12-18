import {openAtlas} from './entry';
import { expect, test } from '@playwright/test';

test('renders WebGL and communicates with a real worker without external requests', async ({ page }, testInfo) => {
  const errors: string[] = [];
  const external: string[] = [];
  const workers: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('worker', (worker) => workers.push(worker.url()));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
      external.push(url.href);
      return route.abort();
    }
    return route.continue();
  });
  await page.goto('/');await openAtlas(page);
  await expect(page.getByTestId('renderer-status')).toHaveAttribute('data-status', 'ready');
  await expect(page.getByTestId('worker-status')).toHaveAttribute('data-status', 'ready');
  await expect(page.locator('canvas[data-renderer="webgl"]')).toHaveCount(1);
  expect(workers.some((url) => url.includes('simulation.worker'))).toBe(true);
  const actualWebGL = await page.locator('canvas').evaluate((canvas) => {
    const element = canvas as HTMLCanvasElement;
    return Boolean(element.getContext('webgl2') || element.getContext('webgl'));
  });
  expect(actualWebGL).toBe(true);
  await page.getByRole('button', { name: 'Kontrollera grunden' }).click();
  await expect(page.getByText('Bakgrundsmotorn svarade. Kartans aktuella tillstånd är intakt.')).toBeVisible();
  await page.getByRole('button', { name: 'Kontrollera grunden' }).click();
  await expect(page.getByTestId('worker-status')).toHaveAttribute('data-status', 'ready');
  await page.getByRole('combobox', { name: 'Språk' }).selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('A world on a map sheet.');
  await page.getByRole('button', { name: 'Check the foundation' }).click();
  await expect(page.getByText('The background engine replied. The current map state is intact.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Language' }).selectOption('sv');
  await expect(page.getByTestId('renderer-status')).toHaveAttribute('data-status', 'ready');
  await page.getByRole('button', { name: 'Politisk', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Politisk', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Terräng', exact: true }).click();
  await page.getByRole('combobox', { name: 'KÄLLGRANSKADE RIKEN' }).selectOption('sweden');
  await expect(page.getByTestId('country-record')).toContainText('Kalmarunionen');
  await expect(page.getByTestId('country-record')).toContainText('Uppskattat · låg säkerhet');
  await page.getByRole('combobox', { name: 'KÄLLGRANSKADE RIKEN' }).selectOption('');
  await page.getByRole('button', { name: 'Zooma in', exact: true }).click();
  await expect(page.locator('.map-tools>span')).not.toHaveText('100%');
  await page.getByRole('button', { name: 'Visa hela kartan', exact: true }).click();
  await expect(page.locator('.map-tools>span')).toHaveText('100%');
  const box = await page.getByTestId('map-host').boundingBox();
  if (!box) throw new Error('Missing map bounds');
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await expect(page.getByTestId('province-panel')).toBeVisible();
  await expect(page.getByTestId('province-panel')).toContainText('Terräng och klimat är grova geografiska spelklasser');
  await page.screenshot({ path: testInfo.outputPath('phase-1b-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('canvas')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await page.locator('canvas').scrollIntoViewIfNeeded();
  await page.screenshot({ path: testInfo.outputPath('phase-1b-narrow.png') });
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('shows a readable error when Web Workers are unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'Worker', { value: class { constructor() { throw new Error('Workers disabled for test'); } } });
  });
  await page.goto('/');await openAtlas(page);
  await expect(page.getByTestId('worker-status')).toHaveAttribute('data-status', 'failed');
  await expect(page.getByText('Bakgrundsmotorn kunde inte svara. Ladda om sidan och kontrollera webbläsarens stöd för Web Workers.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Kontrollera grunden' })).toBeDisabled();
  await expect(page.getByTestId('renderer-status')).toHaveAttribute('data-status', 'ready');
});
