import { mkdirSync, existsSync, copyFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const folder = join(root, 'tools', 'sources', 'natural-earth');
mkdirSync(folder, { recursive: true });
const headers = { 'User-Agent': 'Saecula-geographic-source-review' };
async function read(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`${response.status}: ${url}`);
  return response;
}
function save(name, data) {
  const destination = join(folder, name);
  if (existsSync(destination)) {
    const backup = join(root, '.source-backups');
    mkdirSync(backup, { recursive: true });
    copyFileSync(destination, join(backup, `${Date.now()}-${name}`));
  }
  writeFileSync(destination, data);
}
const revisionResponse = await read('https://api.github.com/repos/nvkelso/natural-earth-vector/commits/master');
const revision = await revisionResponse.json();
const layers = ['ne_10m_land', 'ne_10m_coastline', 'ne_10m_rivers_lake_centerlines', 'ne_10m_lakes', 'ne_10m_geography_regions_polys'];
const files = [];
for (const name of layers) {
  const url = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${revision.sha}/geojson/${name}.geojson`;
  const text = await (await read(url)).text();
  const data = JSON.parse(text);
  if (data.type !== 'FeatureCollection') throw new Error(`Invalid GeoJSON: ${name}`);
  const filename = `${name}.geojson`;
  save(filename, text);
  files.push({ filename, url, sha256: createHash('sha256').update(text).digest('hex'), features: data.features.length });
  console.log(`${name}: ${data.features.length} kartobjekt`);
}
save('manifest.json', JSON.stringify({
  publisher: 'Natural Earth', license: 'Public domain',
  licenseUrl: 'https://www.naturalearthdata.com/about/terms-of-use/',
  revision: revision.sha, revisionDate: revision.commit.committer.date,
  retrievedAt: new Date().toISOString(), files,
}, null, 2) + '\n');
