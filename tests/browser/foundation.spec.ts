import {openAtlas,closeRoom,pickRealm,setLanguage,setMapMode,expectZoom,ready} from './entry';
import { expect, test } from '@playwright/test';
import {openTools} from './aiControls';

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
  await ready(page);
  await expect(page.locator('canvas[data-renderer="webgl"]')).toHaveCount(1);
  expect(workers.some((url) => url.includes('simulation.worker'))).toBe(true);
  const actualWebGL = await page.locator('canvas').evaluate((canvas) => {
    const element = canvas as HTMLCanvasElement;
    return Boolean(element.getContext('webgl2') || element.getContext('webgl'));
  });
  expect(actualWebGL).toBe(true);
  await openTools(page);await page.getByRole('button', { name: 'Kontrollera grunden' }).click();
  await expect(page.getByText('Allt fungerar som det ska.')).toBeVisible();
  await page.getByRole('button', { name: 'Kontrollera grunden' }).click();
  await ready(page);
  await setLanguage(page,'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('.hud-country strong')).toHaveText('Saecula');
  await openTools(page);await page.getByRole('button', { name: 'Check the foundation' }).click();
  await expect(page.getByText('Everything works as it should.')).toBeVisible();
  await setLanguage(page,'sv');
  await ready(page);
  await setMapMode(page,'Politisk');
  await setMapMode(page,'Terräng');
  await pickRealm(page,'sweden');
  await expect(page.getByTestId('country-record')).toContainText('Kalmarunionen');
  await expect(page.getByTestId('country-record')).toContainText('ungefärlig gräns');
  await pickRealm(page,'');await closeRoom(page);
  await page.getByRole('button', { name: 'Zooma in', exact: true }).click();
  await expect(page.getByTestId('map-host')).not.toHaveAttribute('data-zoom','100');
  await page.getByRole('button', { name: 'Visa hela kartan', exact: true }).click();
  await expectZoom(page,'100');
  const box = await page.getByTestId('map-host').boundingBox();
  if (!box) throw new Error('Missing map bounds');
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await expect(page.locator('.realm-pick').getByRole('button',{name:/^Styr /})).toBeVisible();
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
  await expect(page.locator('.atlas-app')).toHaveAttribute('data-worker', 'failed');
  await expect(page.getByText('Spelet svarar inte. Ladda om sidan, eller starta om appen.')).toBeVisible();
  await expect(page.locator('.atlas-app')).toHaveAttribute('data-renderer', 'ready');
});
