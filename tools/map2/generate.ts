// Fas 2b: bygger kartan 1444 ur provinsorterna. Kör: node --max-old-space-size=8192 --import tsx tools/map2/generate.ts
// Resultat: data/map2/atlas.json och granskningsbilden docs/map2/preview.png.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import clipping from 'polygon-clipping';
import { albers, ATLAS_PROJECTION } from '../../src/sim/albers';
import type { MultiPolygon, Point } from '../../src/sim/geometry';
import { loadSeeds } from './check-seeds';
import { elevation } from './elevation';
import { drawLine, encodePng, fillPolygons, toPixel, type Grid } from './raster';
import { grow } from './grow';
import { vectorize } from './vectorize';
import { classify, crossings, longWayRound, neighbours } from './topology';
import { isHistoricalLake } from './lakes';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = (name: string) => join(root, 'tools/sources/natural-earth', `${name}.geojson`);
const projection = albers(ATLAS_PROJECTION);
const CELL = Number(process.env.MAP2_CELL ?? 2); // km per pixel
const log = (text: string) => console.log(`${(performance.now() / 1000).toFixed(1)} s  ${text}`);

interface Feature { properties: Record<string, any>; geometry: { type: string; coordinates: any } }
const features = (name: string): Feature[] => JSON.parse(readFileSync(source(name), 'utf8')).features;
const polygonsOf = (f: Feature): MultiPolygon => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []);
const box = (w: number, s: number, e: number, n: number): MultiPolygon => [[[[w, s], [e, s], [e, n], [w, n], [w, s]]]];
const projectGeometry = (g: MultiPolygon): MultiPolygon => g.map((p) => p.map((r) => r.map((q) => projection.project(q))));

// Orter, hav och riken.
const loaded = loadSeeds();
if (loaded.errors.length) throw new Error(loaded.errors.join('\n'));
const { files } = loaded;
const thinning = JSON.parse(readFileSync(join(root, 'data/map2/thinning.json'), 'utf8')) as { merged: { id: string; into: string }[] };
const mergedIds = new Set(thinning.merged.map((m) => m.id));
const seeds = loaded.seeds.filter((s) => !mergedIds.has(s.id));
const allSeas = JSON.parse(readFileSync(join(root, 'data/map2/seas.json'), 'utf8')).seas as { id: string; name: { sv: string; en: string }; lonLat: Point }[];
const countries = [
  ...(JSON.parse(readFileSync(join(root, 'data/countries.json'), 'utf8')) as { id: string; name: { sv: string; en: string }; color: string }[]),
  ...files.flatMap((f) => f.countries),
];
const color = new Map(countries.map((c) => [c.id, c.color]));
log(`${seeds.length} orter, ${allSeas.length} hav`);

// Ram: alla orter med marginal, avrundad till hela rutor.
const projected = seeds.map((s) => projection.project(s.lonLat));
const margin = 260;
const xs = projected.map((p) => p[0]), ys = projected.map((p) => p[1]);
const x0 = Math.floor((Math.min(...xs) - margin) / 10) * 10, x1 = Math.ceil((Math.max(...xs) + margin) / 10) * 10;
const y0 = Math.floor((Math.min(...ys) - margin) / 10) * 10, y1 = Math.ceil((Math.max(...ys) + margin) / 10) * 10;
const grid: Grid = { x0, y0, cell: CELL, w: Math.round((x1 - x0) / CELL), h: Math.round((y1 - y0) / CELL) };
const N = grid.w * grid.h;
// Havszoner vars punkt ligger utanför ramen tas bort (t.ex. Arabiska havet).
const seas = allSeas.filter((s) => { const [x, y] = projection.project(s.lonLat); return x > x0 && x < x0 + grid.w * CELL && y > y0 && y < y0 + grid.h * CELL; });
log(`rutnät ${grid.w} × ${grid.h} (${((x1 - x0) / 1000).toFixed(1)} × ${((y1 - y0) / 1000).toFixed(1)} tusen km)`);

// Land, sjöar och öknar.
const lonLatBox = box(-45, 2, 90, 84);
const land = new Uint8Array(N);
for (const f of features('ne_10m_land')) {
  const g = polygonsOf(f);
  if (!g.length) continue;
  const clipped = clipping.intersection(g as any, lonLatBox as any) as MultiPolygon;
  if (clipped.length) fillPolygons(grid, projectGeometry(clipped), land, 1);
}
const lake = new Uint8Array(N);
for (const f of features('ne_10m_lakes')) {
  if (!isHistoricalLake(f)) continue;
  const clipped = clipping.intersection(polygonsOf(f) as any, lonLatBox as any) as MultiPolygon;
  if (clipped.length) fillPolygons(grid, projectGeometry(clipped), lake, 1);
}
for (let i = 0; i < N; i++) if (lake[i]) land[i] = 0;
// Sund smalare än en rasterruta stängs annars igen, och då blir Svarta havet ett innanhav. Skär upp dem längs farleden.
const narrows: Point[][] = [
  [[28.98, 41.0], [29.04, 41.07], [29.07, 41.15], [29.12, 41.24]],                  // Bosporen
  [[26.15, 40.03], [26.38, 40.18], [26.6, 40.33], [26.72, 40.42], [26.8, 40.5]],    // Dardanellerna
  [[36.62, 45.48], [36.56, 45.3], [36.58, 45.15], [36.66, 45.0]],                   // Kertjsundet
  [[12.68, 56.12], [12.68, 55.95], [12.8, 55.7], [12.82, 55.45]],                   // Öresund
  [[15.63, 38.28], [15.64, 38.18], [15.6, 38.05]],                                   // Messinasundet
];
const channel = new Float32Array(N);
for (const line of narrows) drawLine(grid, line.map((p) => projection.project(p)), channel, 1, 1.2);
for (let i = 0; i < N; i++) if (channel[i]) { land[i] = 0; lake[i] = 0; }
const desert = new Uint8Array(N);
for (const f of features('ne_10m_geography_regions_polys')) {
  if (f.properties.FEATURECLA !== 'Desert') continue;
  const clipped = clipping.intersection(polygonsOf(f) as any, lonLatBox as any) as MultiPolygon;
  if (clipped.length) fillPolygons(grid, projectGeometry(clipped), desert, 1);
}
log('land, sjöar och öknar ifyllda');

// Höjd och latitud per pixel.
const height = new Float32Array(N), latitude = new Float32Array(N);
for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
  const [lon, lat] = projection.unproject([x0 + (x + 0.5) * CELL, y0 + (y + 0.5) * CELL]);
  height[y * grid.w + x] = elevation(lon, lat);
  latitude[y * grid.w + x] = lat;
}
log('höjder lästa');

// Kostnad: branta sluttningar, högfjäll och öken bromsar; mjukt brus ger organiska gränser.
const slope = new Float32Array(N);
const stepCost = new Float32Array(N);
const noise = smoothNoise(grid, 140 / CELL, 42);
const fine = smoothNoise(grid, 45 / CELL, 7);
const edge = smoothNoise(grid, 90 / CELL, 13);
for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
  const i = y * grid.w + x;
  const e = (xx: number, yy: number) => Math.max(0, height[Math.min(grid.h - 1, Math.max(0, yy)) * grid.w + Math.min(grid.w - 1, Math.max(0, xx))]!);
  const g = Math.hypot(e(x + 1, y) - e(x - 1, y), e(x, y + 1) - e(x, y - 1)) / (2 * CELL); // meter per km
  slope[i] = g;
  const mountain = Math.min(4, g / 22) + Math.max(0, (e(x, y) - 1000) / 600);
  // Två skalor av brus: stora bukter och små krumbukter, så att slättgränser inte blir raka.
  const wobble = (0.72 + 0.56 * noise[i]!) * (0.85 + 0.3 * fine[i]!);
  stepCost[i] = (1 + mountain + desert[i]! * 2.5 * (0.6 + 0.8 * edge[i]!)) * wobble;
}
const crossing = new Float32Array(N);
for (const f of features('ne_10m_rivers_lake_centerlines')) {
  const rank = f.properties.scalerank ?? 99;
  if (rank > 6 || f.properties.featurecla === 'Lake Centerline') continue;
  const penalty = rank <= 3 ? 60 : rank <= 5 ? 35 : 20;
  const lines: Point[][] = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
  for (const line of lines) if (line.some(([lon, lat]) => lon > -45 && lon < 90 && lat > 2 && lat < 84)) drawLine(grid, line.map((p) => projection.project(p)), crossing, penalty, 1.6);
}
log('kostnadsraster klar');

// Tillväxt på land.
const nearestPassable = (p: Point, passable: Uint8Array): number => {
  const [px, py] = toPixel(grid, p);
  let best = -1, bestD = Infinity;
  for (let r = 0; r <= 8 && best < 0; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const x = Math.floor(px) + dx, y = Math.floor(py) + dy;
    if (x < 0 || y < 0 || x >= grid.w || y >= grid.h || !passable[y * grid.w + x]) continue;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = y * grid.w + x; }
  }
  return best;
};
const landSeeds = seeds.map((_, k) => ({ pixel: nearestPassable(projected[k]!, land), label: k }));
for (const [k, s] of landSeeds.entries()) if (s.pixel < 0) console.log(`varning: ${seeds[k]!.id} hittar inget land i rastret`);
const reach = new Float32Array(N);
// I öknen blir kanten mot obygden extra oregelbunden, annars växer oaserna ut till cirklar.
for (let i = 0; i < N; i++) reach[i] = desert[i] ? 0.3 + 1.2 * edge[i]! * fine[i]! * 1.6 : 0.7 + 0.6 * edge[i]!;
const landGrowth = grow({ grid, passable: land, stepCost, crossing, seeds: landSeeds.filter((s) => s.pixel >= 0), maxCost: 450, reach });
let landPixels = 0, labelled = 0;
for (let i = 0; i < N; i++) { if (land[i]) landPixels++; if (landGrowth.label[i]! >= 0) labelled++; }
log(`land ${landPixels} pixlar, varav ${labelled} i provinser`);
const label = landGrowth.label;
// Öar utan egen ort tillfaller närmaste provins inom 60 km.
islandFill(grid, label, land, 30);
log('provinser har vuxit');

// Havszoner växer över öppet vatten.
const water = new Uint8Array(N);
for (let i = 0; i < N; i++) water[i] = !land[i] && !lake[i] ? 1 : 0;
const L = seeds.length;
const seaGrowth = grow({
  grid, passable: water, stepCost: new Float32Array(N).fill(1),
  seeds: seas.map((s, k) => ({ pixel: nearestPassable(projection.project(s.lonLat), water), label: L + k })).filter((s) => s.pixel >= 0),
  maxCost: Infinity,
});
for (let i = 0; i < N; i++) if (label[i]! < 0 && seaGrowth.label[i]! >= 0) label[i] = seaGrowth.label[i]!;
log('havszoner har vuxit');

// Polygoner, grannar, sund och terräng.
const geometry = vectorize(grid, label, L + seas.length);
log('vektoriserat');
const adjacency = neighbours(grid, label);
const straits = longWayRound(crossings(grid, label, land, water, L, 13), adjacency, L, 5);
// De stora historiska överfarterna läggs alltid in, även om rastret råkar ge en landväg runt (t.ex. via Marmaraön).
const forcedStraits: [Point, Point][] = [
  [[28.97, 41.03], [29.06, 41.03]], [[26.39, 40.24], [26.42, 40.1]], [[36.45, 45.36], [36.72, 45.22]],
  [[12.6, 56.03], [12.72, 56.05]], [[15.55, 38.19], [15.66, 38.21]], [[-5.6, 36.03], [-5.4, 35.89]],
];
const landLabelAt = (lonLat: Point) => { const k = nearestPassable(projection.project(lonLat), land); return k >= 0 ? label[k]! : -1; };
for (const [a, b] of forcedStraits) {
  const la = landLabelAt(a), lb = landLabelAt(b);
  if (la < 0 || lb < 0 || la >= L || lb >= L || la === lb || adjacency.get(la)?.get(lb)) continue;
  if (!straits.some(([x, y]) => (x === la && y === lb) || (x === lb && y === la))) straits.push([la, lb, Math.round(projection.project(a).reduce((s, v, k) => s + (v - projection.project(b)[k]!) ** 2, 0) ** 0.5)]);
}
const stats = classify(grid, label, L, { height, slope, desert, latitude });

const id = (k: number) => (k < L ? seeds[k]!.id : `sea-${seas[k - L]!.id}`);
const atlas = {
  version: 1,
  projection: { type: 'albers-equal-area', ...ATLAS_PROJECTION },
  frame: { x0, y0, x1: x0 + grid.w * CELL, y1: y0 + grid.h * CELL, cell: CELL },
  countries: files.flatMap((f) => f.countries),
  provinces: seeds.map((s, k) => ({
    id: s.id, name: s.name, town: s.town, owner: s.owner, confidence: s.confidence, note: s.note ?? null, region: s.region,
    lonLat: s.lonLat, center: projected[k]!.map((v) => Math.round(v * 10) / 10),
    area: Math.round(stats[k]!.pixels * CELL * CELL),
    terrain: stats[k]!.terrain, climate: stats[k]!.climate, coast: [...(adjacency.get(k) ?? new Map()).keys()].some((n) => n >= L),
    neighbors: [...(adjacency.get(k) ?? new Map()).entries()].filter(([n, c]) => n < L && c >= 2).map(([n]) => id(n)).sort(),
    seas: [...(adjacency.get(k) ?? new Map()).keys()].filter((n) => n >= L).map(id).sort(),
    geometry: round(geometry[k]!),
  })),
  seas: seas.map((s, k) => ({
    id: id(L + k), name: s.name, lonLat: s.lonLat, center: projection.project(s.lonLat).map((v) => Math.round(v * 10) / 10),
    neighbors: [...(adjacency.get(L + k) ?? new Map()).keys()].filter((n) => n >= L).map(id).sort(),
    geometry: round(geometry[L + k]!),
  })),
  crossings: straits.map(([a, b, km]) => ({ from: id(a), to: id(b), km: Math.round(km) })),
};
const empty = atlas.provinces.filter((p) => !p.geometry.length).map((p) => p.id);
if (empty.length) console.log(`varning: provinser utan yta: ${empty.join(', ')}`);
writeFileSync(join(root, 'data/map2/atlas.json'), JSON.stringify(atlas));
log(`skrev data/map2/atlas.json: ${atlas.provinces.length} provinser, ${atlas.seas.length} hav, ${atlas.crossings.length} sund`);

// Granskningsbild: ägarfärg, skuggning, gränser.
mkdirSync(join(root, 'docs/map2'), { recursive: true });
const rgb = new Uint8Array(N * 3);
const parse = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const ownerColor = seeds.map((s) => parse(color.get(s.owner) ?? '#888888'));
for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
  const i = y * grid.w + x, l = label[i]!;
  const right = x + 1 < grid.w ? label[i + 1]! : l, down = y + 1 < grid.h ? label[i + grid.w]! : l;
  let c: number[];
  if (l >= 0 && l < L) {
    c = ownerColor[l]!;
    const shade = 1 - Math.min(0.35, slope[i]! / 120);
    c = c.map((v) => v * shade);
    const otherOwner = (n: number) => n >= 0 && n < L && seeds[n]!.owner !== seeds[l]!.owner;
    if (otherOwner(right) || otherOwner(down)) c = [40, 30, 20];
    else if ((right !== l && right >= 0 && right < L) || (down !== l && down >= 0 && down < L)) c = c.map((v) => v * 0.78);
  } else if (l >= L) {
    c = (right !== l && right >= L) || (down !== l && down >= L) ? [150, 170, 185] : [196, 210, 214];
  } else c = land[i] ? [214, 200, 170] : lake[i] ? [170, 195, 205] : [196, 210, 214];
  rgb.set(c.map((v) => Math.max(0, Math.min(255, Math.round(v)))), i * 3);
}
writeFileSync(join(root, 'docs/map2/preview.png'), encodePng(grid.w, grid.h, rgb));
log('skrev docs/map2/preview.png');

function round(g: MultiPolygon): MultiPolygon {
  return g.map((p) => p.map((r) => r.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10] as Point)));
}

function islandFill(g: Grid, labels: Int32Array, landMask: Uint8Array, reach: number): void {
  // Bredden-först från alla märkta landpixlar, genom vilka pixlar som helst, men skriver bara på omärkt land.
  const dist = new Int32Array(g.w * g.h).fill(-1);
  const owner = new Int32Array(g.w * g.h).fill(-1);
  let frontier: number[] = [];
  for (let i = 0; i < g.w * g.h; i++) if (labels[i]! >= 0) { dist[i] = 0; owner[i] = labels[i]!; frontier.push(i); }
  for (let step = 1; step <= reach && frontier.length; step++) {
    const next: number[] = [];
    for (const i of frontier) {
      const x = i % g.w, y = (i / g.w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx!, ny = y + dy!;
        if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) continue;
        const j = ny * g.w + nx;
        if (dist[j] !== -1) continue;
        dist[j] = step; owner[j] = owner[i]!; next.push(j);
        if (landMask[j] && labels[j] === -1) labels[j] = owner[i]!;
      }
    }
    frontier = next;
  }
}

function smoothNoise(g: Grid, scale: number, seed: number): Float32Array {
  const hash = (x: number, y: number) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const s = (t: number) => t * t * (3 - 2 * t);
  const out = new Float32Array(g.w * g.h);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    let v = 0, amp = 0.6, f = 1 / scale, total = 0;
    for (let o = 0; o < 3; o++) {
      const fx = x * f, fy = y * f, xi = Math.floor(fx), yi = Math.floor(fy), tx = s(fx - xi), ty = s(fy - yi);
      const a = hash(xi + o * 991, yi), b = hash(xi + 1 + o * 991, yi), c = hash(xi + o * 991, yi + 1), d = hash(xi + 1 + o * 991, yi + 1);
      v += amp * ((a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty);
      total += amp; amp *= 0.5; f *= 2.3;
    }
    out[y * g.w + x] = v / total;
  }
  return out;
}
