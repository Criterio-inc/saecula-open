// Fas 3a: bakar kartbordets bilder i stil B vid bygget.
//  public/map2/base.jpg   pergament, sepiaterräng, bergsskraffering, kustlinjer i havet (utan riken)
//  public/map2/ids.png    R,G = provinsindex + 1, B = avstånd till provinsgräns (pixlar × 8), A = 255
//  public/map2/near.png   R,G = provinsen på andra sidan närmaste gräns (index + 1), B = land (255) eller vatten (0), A = 255
// Alfa hålls på 255 så att webbläsaren aldrig förmultiplicerar bort provinsnumren.
//  public/map2/atlas-meta.json  ram, upplösning och provinsordning
// Kör efter export-game.ts: node --max-old-space-size=12288 --import tsx tools/map2/bake.ts  (JPEG-steget kräver macOS sips)
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import clipping from 'polygon-clipping';
import { albers, ATLAS_PROJECTION } from '../../src/sim/albers';
import type { MultiPolygon } from '../../src/sim/geometry';
import { mapSchema } from '../../src/data/mapSchema';
import { distanceField, valueNoise, hex, mix, clamp01 } from '../../src/styleprov/terrain';
import { elevation } from './elevation';
import { encodePng, fillPolygons, type Grid } from './raster';
import { isHistoricalLake } from './lakes';
import { encodeRgba } from './png';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = join(root, 'public/map2');
const projection = albers(ATLAS_PROJECTION);
const log = (text: string) => console.log(`${(performance.now() / 1000).toFixed(1)} s  ${text}`);
const map = mapSchema.parse(JSON.parse(readFileSync(join(root, 'data/map.json'), 'utf8')));

// Rutnät: högst 4096 pixlar på bredden, så att texturen fungerar på alla grafikkort.
const [x0, y0, x1, y1] = map.bounds;
const W = 4096, cell = (x1 - x0) / W, H = Math.round((y1 - y0) / cell);
const grid: Grid = { x0, y0, cell, w: W, h: H };
const N = W * H;
log(`rutnät ${W} × ${H}, ${cell.toFixed(2)} km per pixel`);

// Provinsraster.
const ids = new Int32Array(N);
map.provinces.forEach((p, k) => fillPolygons(grid, p.geometry, ids, k + 1));
log('provinser rastrerade');

// Land med exakt kust (Natural Earth), utan sjöar.
interface Feature { properties: Record<string, any>; geometry: { type: string; coordinates: any } }
const features = (name: string): Feature[] => JSON.parse(readFileSync(join(root, 'tools/sources/natural-earth', `${name}.geojson`), 'utf8')).features;
const polygonsOf = (f: Feature): MultiPolygon => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []);
const box: MultiPolygon = [[[[-60, 0], [130, 0], [130, 86], [-60, 86], [-60, 0]]]];
const project = (g: MultiPolygon): MultiPolygon => g.map((p) => p.map((r) => r.map((q) => projection.project(q))));
const land = new Uint8Array(N);
for (const f of features('ne_10m_land')) { const g = clipping.intersection(polygonsOf(f) as any, box as any) as MultiPolygon; if (g.length) fillPolygons(grid, project(g), land, 1); }
const lake = new Uint8Array(N);
for (const f of features('ne_10m_lakes')) { if (!isHistoricalLake(f)) continue; const g = clipping.intersection(polygonsOf(f) as any, box as any) as MultiPolygon; if (g.length) fillPolygons(grid, project(g), lake, 1); }
for (let i = 0; i < N; i++) if (lake[i]) land[i] = 0;
log('land och sjöar');

// Höjd, skuggning och lutning.
const height = new Float32Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const [lon, lat] = projection.unproject([x0 + (x + 0.5) * cell, y0 + (y + 0.5) * cell]);
  height[y * W + x] = elevation(lon, lat);
}
const at = (x: number, y: number) => Math.max(0, height[Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))]!);
const shade = new Float32Array(N), slope = new Float32Array(N);
const lights = [[-0.62, -0.62, 0.48, 0.65], [-0.85, 0, 0.53, 0.2], [0, -0.85, 0.53, 0.15]] as const;
const flat = lights.reduce((s, [, , lz, w]) => s + lz * w, 0);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const gx = (at(x + 1, y) - at(x - 1, y)) / (2 * cell * 1000), gy = (at(x, y + 1) - at(x, y - 1)) / (2 * cell * 1000);
  slope[y * W + x] = Math.hypot(gx, gy) * 1000; // meter per km
  const dzdx = gx * 9, dzdy = gy * 9, len = Math.hypot(dzdx, dzdy, 1);
  let s = 0;
  for (const [lx, ly, lz, w] of lights) s += w * Math.max(0, (-dzdx * lx - dzdy * ly + lz) / len);
  shade[y * W + x] = s / flat;
}
log('terräng');

// Pergamentet: papper, sepiaskugga på land, kustlinjer som klingar av ut i havet.
const seaDist = distanceField(W, H, (i) => land[i] === 1);
const noise = valueNoise(3), fibre = valueNoise(11);
const paper = hex('#eadbb8'), stain = hex('#cdb688'), ink = hex('#5b4126'), seaShallow = hex('#d3d8c3'), seaDeep = hex('#9fb6b2');
const rgb = new Uint8Array(N * 3);
for (let i = 0; i < N; i++) {
  const x = i % W, y = (i / W) | 0;
  const n = noise(x / 280, y / 280), f = fibre(x / 6, y / 18);
  let base = mix(paper, stain, clamp01(n * 0.55 - 0.12));
  base = base.map((c) => c * (0.97 + f * 0.05));
  let color: number[];
  if (land[i]) color = base.map((c) => c * (0.74 + 0.26 * Math.min(1.15, shade[i]!)));
  else {
    // Havet: ljust vid kusten, djupare blågrönt ute till havs, med fyra kusttoningslinjer.
    const d = seaDist[i]!, depth = clamp01(d / 140);
    let sea = mix(base, mix(seaShallow, seaDeep, depth * depth * (3 - 2 * depth)), 0.78);
    const spacing = 4.6, k = d / spacing;
    const line = k > 4.5 ? 0 : Math.max(0, 1 - (Math.abs(k - Math.round(k)) * spacing) / 0.7) * (1 - k / 5);
    sea = mix(sea, ink, Math.min(0.6, line * 0.3 + Math.max(0, 1 - d / 1.8) * 0.65));
    color = sea;
  }
  rgb[i * 3] = color[0]!; rgb[i * 3 + 1] = color[1]!; rgb[i * 3 + 2] = color[2]!;
}
// Bergsskraffering: korta streck nedför sluttningen, stämplade i bilden.
const stamp = (fx: number, fy: number, alpha: number) => {
  const x = Math.round(fx), y = Math.round(fy);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  for (let c = 0; c < 3; c++) rgb[i + c] = rgb[i + c]! * (1 - alpha) + ink[c]! * alpha;
};
const jitter = valueNoise(5);
for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) {
  const jx = x + (jitter(x, y * 1.7) - 0.5) * 4, jy = y + (jitter(x * 1.3, y) - 0.5) * 4;
  const ix = Math.round(jx), iy = Math.round(jy);
  if (ix < 1 || iy < 1 || ix >= W - 1 || iy >= H - 1 || !land[iy * W + ix]) continue;
  const g = slope[iy * W + ix]!, e = at(ix, iy);
  if (g < 22 || e < 300) continue;
  const gx = at(ix + 1, iy) - at(ix - 1, iy), gy = at(ix, iy + 1) - at(ix, iy - 1), gl = Math.hypot(gx, gy) || 1;
  const ux = -gx / gl, uy = -gy / gl, len = Math.min(5, 1.5 + g / 40), lit = ux * 0.7 + uy * 0.7 < 0;
  const alpha = Math.min(0.7, 0.2 + g / 150) * (lit ? 0.55 : 1);
  for (let s = 0; s <= len; s += 0.5) stamp(jx + ux * s, jy + uy * s, alpha);
}
// Mörk kustlinje på landsidan.
const coastDist = distanceField(W, H, (i) => land[i] === 0);
for (let i = 0; i < N; i++) if (land[i] && coastDist[i]! < 1.6) {
  const a = (1 - coastDist[i]! / 1.6) * 0.85;
  for (let c = 0; c < 3; c++) rgb[i * 3 + c] = rgb[i * 3 + c]! * (1 - a) + ink[c]! * a;
}
log('pergament målat');

// Avstånd till närmaste provinsgräns och provinsen på andra sidan (chamfer med etikettspridning).
const dist = new Float32Array(N).fill(1e9), across = new Int32Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = y * W + x, a = ids[i]!;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    const b = ids[ny * W + nx]!;
    if (b !== a && b !== 0 && a !== 0) { dist[i] = 0.5; across[i] = b; break; }
  }
}
const pass = (forward: boolean) => {
  const nb = forward ? [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.414], [1, -1, 1.414]] : [[1, 0, 1], [0, 1, 1], [1, 1, 1.414], [-1, 1, 1.414]];
  for (let yy = 0; yy < H; yy++) {
    const y = forward ? yy : H - 1 - yy;
    for (let xx = 0; xx < W; xx++) {
      const x = forward ? xx : W - 1 - xx, i = y * W + x;
      for (const [dx, dy, c] of nb) {
        const nx = x + dx!, ny = y + dy!;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx;
        // Bara inom samma provins: avståndet gäller den egna provinsens gräns.
        if (ids[j] !== ids[i]) continue;
        const v = dist[j]! + c!;
        if (v < dist[i]!) { dist[i] = v; across[i] = across[j]!; }
      }
    }
  }
};
pass(true); pass(false);
log('gränsavstånd');

// Skriv bilderna.
mkdirSync(out, { recursive: true });
const idsRgba = new Uint8Array(N * 4), nearRgba = new Uint8Array(N * 4);
const landCoverage = (i: number) => (land[i] ? 255 : 0);
for (let i = 0; i < N; i++) {
  const id = ids[i]!, other = across[i]!;
  idsRgba[i * 4] = id >> 8; idsRgba[i * 4 + 1] = id & 255; idsRgba[i * 4 + 2] = Math.min(255, Math.round(dist[i]! * 8)); idsRgba[i * 4 + 3] = 255;
  nearRgba[i * 4] = other >> 8; nearRgba[i * 4 + 1] = other & 255; nearRgba[i * 4 + 2] = landCoverage(i); nearRgba[i * 4 + 3] = 255;
}
writeFileSync(join(out, 'ids.png'), encodeRgba(W, H, idsRgba));
writeFileSync(join(out, 'near.png'), encodeRgba(W, H, nearRgba));
const tmp = join(out, 'base.tmp.png');
writeFileSync(tmp, encodePng(W, H, rgb));
execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '84', tmp, '--out', join(out, 'base.jpg')], { stdio: 'ignore' });
rmSync(tmp);
writeFileSync(join(out, 'atlas-meta.json'), JSON.stringify({ x0, y0, cell, width: W, height: H, distanceScale: 8, provinces: map.provinces.map((p) => p.id) }));
log('skrev public/map2/base.jpg, ids.png, near.png, atlas-meta.json');
