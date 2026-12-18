// Hämtar källorna till stilprovet och den nya kartan. De är stora och ligger därför utanför Git.
// Höjdrutor: Terrarium från AWS Open Data (elevation-tiles-prod). Provinser: Natural Earth admin-1, public domain.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';

const root = new URL('../sources/', import.meta.url).pathname;
const jobs = [];
for (const [z, x0, x1, y0, y1] of [[5, 12, 23, 5, 15], [6, 32, 39, 13, 21]]) {
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) jobs.push({
    path: `${root}terrain/${z}/${x}/${y}.png`,
    url: `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`,
  });
}
jobs.push({
  path: `${root}natural-earth/ne_10m_admin_1_states_provinces.geojson`,
  url: 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson',
});
let fetched = 0;
for (let i = 0; i < jobs.length; i += 12) {
  await Promise.all(jobs.slice(i, i + 12).map(async ({ path, url }) => {
    if (existsSync(path)) return;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status}: ${url}`);
    mkdirSync(path.slice(0, path.lastIndexOf('/')), { recursive: true });
    writeFileSync(path, Buffer.from(await response.arrayBuffer()));
    fetched++;
  }));
}
console.log(`hämtade ${fetched} filer, ${jobs.length - fetched} fanns redan`);
