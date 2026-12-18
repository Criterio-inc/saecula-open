// Tar skärmbilder av stilproven i riktig Chrome, 1440 × 900 med Retina-täthet.
// Kör: node tools/styleprov/shoot.mjs [A B C] med utvecklingsservern igång på port 5195.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const styles = process.argv.slice(2).length ? process.argv.slice(2) : ['A', 'B', 'C'];
const out = new URL('../../docs/stil/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
for (const style of styles) {
  await page.goto(`http://localhost:5195/styleprov.html?stil=${style}`);
  await page.waitForSelector('body[data-ready="true"]', { timeout: 120000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}stil-${style}.png` });
  console.log(`docs/stil/stil-${style}.png`);
}
await browser.close();
