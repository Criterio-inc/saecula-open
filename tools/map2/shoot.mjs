// Granskningsbilder av fas 2:s karta i stil B, ritade i riktig Chrome. Kräver utvecklingsservern på port 5195.
// Kör: node tools/map2/shoot.mjs [namn ...]
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const views = {
  hela: '',
  norden: '&vy=18,60,2400',
  vast: '&vy=-2,46,2600',
  mitt: '&vy=14,48,2000',
  ost: '&vy=34,52,2800',
  sydost: '&vy=32,37,3000',
  orienten: '&vy=46,32,3200',
};
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(views);
const out = new URL('../../docs/map2/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
for (const name of wanted) {
  await page.goto(`http://localhost:5195/styleprov.html?stil=B&karta=hela${views[name]}`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 180000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}karta-${name}.jpg`, type: 'jpeg', quality: 82 });
  console.log(`docs/map2/karta-${name}.jpg`);
}
await browser.close();
