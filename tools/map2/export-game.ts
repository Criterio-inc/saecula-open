// Fas 2d: skriver den nya kartan i spelets format, data/map.json och data/countries.json.
// Kör efter generate.ts och palette.ts: node --max-old-space-size=8192 --import tsx tools/map2/export-game.ts
// De tidigare filerna finns kvar i Git (före fas 2d).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import clipping from 'polygon-clipping';
import { albers, ATLAS_PROJECTION } from '../../src/sim/albers';
import { contains, geometryBounds, multiArea, simplifyLine, type MultiPolygon, type Point } from '../../src/sim/geometry';
import { CAPITAL_TOWNS } from './capitals';
import { isHistoricalLake } from './lakes';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (path: string) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const atlas = read('data/map2/atlas.json');
const palette = read('data/map2/palette.json') as Record<string, string>;
const oldCountries = read('data/countries.json') as Record<string, any>[];
const projection = albers(ATLAS_PROJECTION);

interface Feature { properties: Record<string, any>; geometry: { type: string; coordinates: any } }
const features = (name: string): Feature[] => read(`tools/sources/natural-earth/${name}.geojson`).features;
const polygonsOf = (f: Feature): MultiPolygon => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []);
const box: MultiPolygon = [[[[-45, 2], [90, 2], [90, 84], [-45, 84], [-45, 2]]]];
const r1 = (v: number) => Math.round(v * 10) / 10;
const projectAll = (g: MultiPolygon, tolerance: number): MultiPolygon => g
  .map((polygon) => polygon.map((ring) => {
    const simple = simplifyLine(ring.map((p) => projection.project(p).map(r1) as Point), tolerance);
    return simple.length && (simple[0]![0] !== simple[simple.length - 1]![0] || simple[0]![1] !== simple[simple.length - 1]![1]) ? [...simple, simple[0]!] : simple;
  }).filter((ring) => ring.length >= 4))
  .filter((polygon) => polygon.length);

// Riken: gamla poster behålls, nya läggs till, alla får paletten.
const used = new Set<string>(atlas.provinces.map((p: { owner: string }) => p.owner));
const countries = [
  ...oldCountries.map((c) => ({ ...c, color: palette[c.id] ?? c.color, flag: { ...c.flag, colors: [palette[c.id] ?? c.color, ...c.flag.colors.slice(1)] } })),
  ...atlas.countries.filter((c: { id: string }) => !oldCountries.some((o) => o.id === c.id)).map((c: { id: string; name: { sv: string; en: string }; color: string; note: string }) => ({
    id: c.id, name: c.name, color: palette[c.id] ?? c.color,
    flag: { pattern: 'bands', colors: [palette[c.id] ?? c.color, '#e7ddbc', '#3a2a1a'] },
    source: ['map2:seeds'], confidence: 'medel', confidenceScope: 'identity-only', geometryConfidence: 'låg',
    ownerAssignmentAllowed: true, union: null,
  })),
];

// Huvudort: känd huvudstad i riket om en finns, annars rikets första ort.
const capitalOf = new Map<string, any>();
for (const p of atlas.provinces) {
  const current = capitalOf.get(p.owner);
  if (!current || (!CAPITAL_TOWNS.has(current.town) && CAPITAL_TOWNS.has(p.town))) capitalOf.set(p.owner, p);
}

// Mittpunkten ska ligga inne i provinsen (kuststäder kan ligga strax utanför rasterkusten).
function interiorPoint(geometry: MultiPolygon, prefer: Point): Point {
  if (contains(prefer, geometry)) return prefer;
  const largest = [...geometry].sort((a, b) => multiArea([b]) - multiArea([a]))[0]!;
  const [x0, y0, x1, y1] = geometryBounds([largest]);
  let best: Point = prefer, bestD = Infinity;
  for (let i = 0; i <= 40; i++) for (let j = 0; j <= 40; j++) {
    const p: Point = [r1(x0 + ((x1 - x0) * (i + 0.5)) / 41), r1(y0 + ((y1 - y0) * (j + 0.5)) / 41)];
    const d = (p[0] - prefer[0]) ** 2 + (p[1] - prefer[1]) ** 2;
    if (d < bestD && contains(p, [largest])) { best = p; bestD = d; }
  }
  return best;
}

// Sund: ändpunkterna blir landgrannar (så att arméer kan gå över) och får ett namn.
const namedStraits = new Set(['sea-bosporus', 'sea-dardanelles', 'sea-kerch-strait', 'sea-gibraltar', 'sea-dover-strait', 'sea-otranto', 'sea-kalmar-sound', 'sea-belt-sea', 'sea-kattegat', 'sea-strait-of-sicily', 'sea-north-channel', 'sea-hormuz']);
const byId = new Map<string, any>(atlas.provinces.map((p: any) => [p.id, p]));
const seaName = new Map<string, { sv: string; en: string }>(atlas.seas.map((s: any) => [s.id, s.name]));
const extra = new Map<string, Set<string>>();
const crossings = atlas.crossings.map((c: any) => {
  for (const [a, b] of [[c.from, c.to], [c.to, c.from]]) extra.set(a, (extra.get(a) ?? new Set()).add(b));
  const a = byId.get(c.from), b = byId.get(c.to);
  const shared = (a.seas as string[]).filter((s) => b.seas.includes(s));
  const strait = shared.find((s) => namedStraits.has(s));
  const name = strait ? seaName.get(strait)! : { sv: `Överfarten ${a.town}–${b.town}`, en: `${a.town}–${b.town} crossing` };
  return { from: c.from, to: c.to, type: 'strait', source: 'map2:raster-gap', name, confidence: 'medel' };
});

// Oaser omgivna av obygd (Siwa, Khwarezm) får karavanvägar till de två närmaste provinserna.
for (const p of atlas.provinces) {
  if (p.neighbors.length || p.seas.length || extra.has(p.id)) continue;
  const nearest = atlas.provinces.filter((q: any) => q.id !== p.id)
    .map((q: any) => ({ id: q.id, d: (q.center[0] - p.center[0]) ** 2 + (q.center[1] - p.center[1]) ** 2 }))
    .sort((a: any, b: any) => a.d - b.d).slice(0, 2);
  for (const n of nearest) for (const [a, b] of [[p.id, n.id], [n.id, p.id]]) extra.set(a, (extra.get(a) ?? new Set()).add(b));
}

const base = {
  development: null, culture: null, religion: null, tradeGood: null, fortification: null, buildings: [], unrest: null,
  autonomy: null, supplyCapacity: null, population: null, regionId: null,
};
const provinces = [
  ...atlas.provinces.map((p: any) => ({
    id: p.id, name: p.name, kind: 'land', owner: p.owner, controller: p.owner, geometry: p.geometry,
    center: interiorPoint(p.geometry, p.center), location: p.lonLat,
    neighbors: [...new Set([...p.neighbors, ...p.seas, ...(extra.get(p.id) ?? [])])].sort(),
    terrain: p.terrain, climate: p.climate, coast: p.coast, port: p.coast, ...base,
    source: `map2:${p.region}:${p.id}`, confidence: p.confidence,
    geometrySource: 'map2-grown-from-towns-natural-earth-terrarium', geometryConfidence: 'medel',
    ownershipStatus: 'estimated', terrainSource: 'map2-terrarium-elevation', climateSource: 'map2-latitude-elevation',
    environmentConfidence: 'medel', portStatus: p.coast ? 'estimated' : 'none',
  })),
  ...atlas.seas.map((s: any) => ({
    id: s.id, name: s.name, kind: 'sea', owner: null, controller: null, geometry: s.geometry,
    center: interiorPoint(s.geometry, s.center), location: s.lonLat,
    neighbors: [...s.neighbors, ...atlas.provinces.filter((p: any) => p.seas.includes(s.id)).map((p: any) => p.id)].sort(),
    terrain: 'sea', climate: 'sea', coast: false, port: false, ...base,
    source: 'map2:seas', confidence: 'hög', geometrySource: 'map2-grown-sea-zones', geometryConfidence: 'medel',
    ownershipStatus: 'none', terrainSource: 'natural-earth-physical', climateSource: 'not-applicable-sea',
    environmentConfidence: 'medel', portStatus: 'none',
  })),
];

const lakes = features('ne_10m_lakes').filter(isHistoricalLake).flatMap((f) => clipping.intersection(polygonsOf(f) as any, box as any) as MultiPolygon);
const rivers = features('ne_10m_rivers_lake_centerlines')
  .filter((f) => (f.properties.scalerank ?? 99) <= 7 && f.properties.featurecla !== 'Lake Centerline')
  .flatMap((f) => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : []) as Point[][])
  .filter((line) => line.some(([lon, lat]) => lon > -45 && lon < 90 && lat > 2 && lat < 84))
  .map((line) => simplifyLine(line.map((p) => projection.project(p).map(r1) as Point), 0.8))
  .filter((line) => line.length >= 2);

// Masker ur provinserna själva, så att land- och havsmask täcker exakt samma ytor som provinserna.
// Havet delas i bassänger (sammanhängande vatten), t.ex. Kaspiska havet och Röda havet för sig.
const unite = (parts: MultiPolygon[]): MultiPolygon => (parts.length ? clipping.union(...(parts as [any, ...any[]])) as MultiPolygon : []);
const landMask = unite(atlas.provinces.map((p: any) => p.geometry));
const seaIds = atlas.seas.map((s: any) => s.id as string);
const basinOf = new Map<string, number>();
let basins = 0;
for (const start of seaIds) {
  if (basinOf.has(start)) continue;
  const stack = [start];
  basinOf.set(start, basins);
  while (stack.length) {
    const current = stack.pop()!;
    for (const n of atlas.seas.find((s: any) => s.id === current)!.neighbors) if (!basinOf.has(n)) { basinOf.set(n, basins); stack.push(n); }
  }
  basins++;
}
const seaMask: MultiPolygon = [];
for (let b = 0; b < basins; b++) {
  const united = unite(atlas.seas.filter((s: any) => basinOf.get(s.id) === b).map((s: any) => s.geometry));
  seaMask.push(...united);
}
console.log(`${basins} havsbassänger, sjömask ${seaMask.length} polygoner, landmask ${landMask.length} polygoner`);

const f = atlas.frame;
const map = {
  version: 1,
  seed: 42,
  settings: {
    bounds: [-25, 15, 65, 72],
    projection: { type: 'albers-equal-area', standard: ATLAS_PROJECTION.standard, center: ATLAS_PROJECTION.center },
    landProvinceTarget: atlas.provinces.length, seaZoneTarget: atlas.seas.length, lloydIterations: 0,
  },
  bounds: [f.x0, f.y0, f.x1, f.y1],
  landMask,
  seaMask,
  lakes: projectAll(lakes, 1),
  rivers,
  mountains: [],
  provinces,
  crossings,
  regions: [],
  capitals: [...capitalOf].map(([countryId, p]) => ({
    countryId, provinceId: p.id, name: { sv: p.town, en: p.town }, location: p.lonLat, position: provinces.find((q) => q.id === p.id)!.center, source: ['map2:seeds'], confidence: 'medel',
  })),
};
writeFileSync(join(root, 'data/map.json'), JSON.stringify(map));
writeFileSync(join(root, 'data/countries.json'), JSON.stringify(countries, null, 2) + '\n');
console.log(`data/map.json: ${atlas.provinces.length} land, ${atlas.seas.length} hav, ${map.capitals.length} huvudorter; data/countries.json: ${countries.length} riken (${used.size} med land)`);
