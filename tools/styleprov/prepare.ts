// Fas 1, stilprov: bygger ett litet kartunderlag för Östersjön 1444 ur Natural Earth.
// Ägarfördelningen är ett trovärdigt utkast för att pröva utseendet, inte fas 2:s slutliga karta.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import clipping from 'polygon-clipping';
import { project, simplifyLine, type Point, type MultiPolygon } from '../../src/sim/geometry';
import { owners, cities, ownerFor, splits } from './baltic1444';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = join(root, 'tools/sources/natural-earth');
export const center: Point = [20, 58];
const box: [number, number, number, number] = [0, 50, 45, 71];
const boxPolygon: MultiPolygon = [[[[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]], [box[0], box[1]]]]];

interface Feature { properties: Record<string, any>; geometry: { type: string; coordinates: any } }
const read = (name: string): Feature[] => JSON.parse(readFileSync(join(source, `${name}.geojson`), 'utf8')).features;
const polygons = (f: Feature): MultiPolygon =>
  f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];

const tolerance = 0.9;
const projectGeometry = (geometry: MultiPolygon): MultiPolygon =>
  geometry
    .map((polygon) => polygon.map((ring) => simplifyLine(ring.map((p) => roundPoint(project(p, center))), tolerance)).filter((ring) => ring.length >= 4))
    .filter((polygon) => polygon.length > 0);
const roundPoint = (p: Point): Point => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];

function inBox(geometry: MultiPolygon): MultiPolygon {
  return clipping.intersection(geometry as any, boxPolygon as any) as MultiPolygon;
}

// Provinser: Natural Earth admin-1, lettiska kommuner sammanslagna till landskap, några delade längs en linje.
const wanted = new Set(['SWE', 'NOR', 'FIN', 'ALD', 'DNK', 'DEU', 'POL', 'LTU', 'LVA', 'EST', 'RUS', 'BLR', 'NLD', 'UKR']);
const groups = new Map<string, { name: string; owner: string; parts: MultiPolygon[] }>();
for (const feature of read('ne_10m_admin_1_states_provinces')) {
  const p = feature.properties;
  if (!wanted.has(p.adm0_a3) || p.longitude < box[0] - 3 || p.longitude > box[2] + 5 || p.latitude < box[1] - 3) continue;
  const geometry = polygons(feature);
  const pieces = splits[p.iso_3166_2] ? splitBy(geometry, splits[p.iso_3166_2]!) : [{ suffix: '', geometry, at: [p.longitude, p.latitude] as Point }];
  for (const piece of pieces) {
    const { id, name, owner } = ownerFor(p.adm0_a3, p.iso_3166_2, p.name_sv || p.name, piece.at, piece.suffix);
    const group = groups.get(id) ?? { name, owner, parts: [] };
    group.parts.push(piece.geometry);
    groups.set(id, group);
  }
}

function splitBy(geometry: MultiPolygon, rule: { lon?: number; lat?: number; west: string; east: string }) {
  const big = 200;
  const a: MultiPolygon = rule.lon !== undefined
    ? [[[[-big, -90], [rule.lon, -90], [rule.lon, 90], [-big, 90], [-big, -90]]]]
    : [[[[-big, -90], [big, -90], [big, rule.lat!], [-big, rule.lat!], [-big, -90]]]];
  const first = clipping.intersection(geometry as any, a as any) as MultiPolygon;
  const second = clipping.difference(geometry as any, a as any) as MultiPolygon;
  const mid = (g: MultiPolygon): Point => {
    const ring = g[0]?.[0] ?? [[0, 0]];
    const s = ring.reduce((acc, q) => [acc[0] + q[0], acc[1] + q[1]], [0, 0]);
    return [s[0] / ring.length, s[1] / ring.length];
  };
  return [
    { suffix: rule.west, geometry: first, at: mid(first) },
    { suffix: rule.east, geometry: second, at: mid(second) },
  ].filter((x) => x.geometry.length > 0);
}

const provinces = [...groups.entries()].map(([id, g]) => {
  const merged = inBox(clipping.union(...(g.parts as [any, ...any[]])) as MultiPolygon);
  return { id, name: g.name, owner: g.owner, geometry: merged };
}).filter((p) => p.geometry.length > 0);

// Mark som saknar provins i källan (t.ex. delar av Åland) går till närmaste provins.
const land = inBox(clipping.union(...(read('ne_10m_land').map(polygons).filter((g) => g.length) as [any, ...any[]])) as MultiPolygon);
const covered = clipping.union(...(provinces.map((p) => p.geometry) as [any, ...any[]])) as MultiPolygon;
const leftovers = clipping.difference(land as any, covered as any) as MultiPolygon;
const mean = (ring: Point[]): Point => ring.reduce((a, q) => [a[0] + q[0] / ring.length, a[1] + q[1] / ring.length], [0, 0] as Point);
let adopted = 0;
for (const piece of leftovers) {
  const at = mean(piece[0]!);
  let best = provinces[0]!, bestDistance = Infinity;
  for (const p of provinces) for (const polygon of p.geometry) for (const q of polygon[0]!) {
    const d = (q[0] - at[0]) ** 2 + ((q[1] - at[1]) * 1.8) ** 2;
    if (d < bestDistance) { bestDistance = d; best = p; }
  }
  if (bestDistance > 4) continue;
  best.geometry = clipping.union(best.geometry as any, [piece] as any) as MultiPolygon;
  adopted++;
}

const realms = Object.entries(owners).map(([id, o]) => {
  const own = provinces.filter((p) => p.owner === id).map((p) => p.geometry);
  if (own.length === 0) return null;
  const merged = clipping.union(...(own as [any, ...any[]])) as MultiPolygon;
  return { id, ...o, geometry: merged };
}).filter((r): r is NonNullable<typeof r> => r !== null);

const lakes = read('ne_10m_lakes')
  .filter((f) => (f.properties.scalerank ?? 9) <= 9)
  .map((f) => inBox(polygons(f)))
  .filter((g) => g.length > 0);
const rivers = read('ne_10m_rivers_lake_centerlines')
  .filter((f) => (f.properties.scalerank ?? 99) <= 8 && f.properties.featurecla !== 'Lake Centerline')
  .flatMap((f) => {
    const lines: Point[][] = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : [];
    return lines
      .filter((line) => line.some((p) => p[0] > box[0] && p[0] < box[2] && p[1] > box[1] && p[1] < box[3]))
      .map((line) => ({ rank: f.properties.scalerank as number, points: simplifyLine(line.map((p) => roundPoint(project(p, center))), 0.6) }));
  });

const output = {
  center,
  provinces: provinces.map((p) => ({ ...p, geometry: projectGeometry(p.geometry) })),
  realms: realms.map((r) => ({ ...r, geometry: projectGeometry(r.geometry) })),
  land: projectGeometry(land),
  lakes: lakes.map(projectGeometry),
  rivers,
  cities: cities.map((c) => ({ ...c, at: roundPoint(project(c.lonLat, center)) })),
};
mkdirSync(join(root, 'public/styleprov'), { recursive: true });
const text = JSON.stringify(output);
writeFileSync(join(root, 'public/styleprov/baltic.json'), text);
console.log(`provinser ${output.provinces.length} (${adopted} bitar utan källprovins tillagda), riken ${output.realms.length}, floder ${rivers.length}, sjöar ${lakes.length}, ${(text.length / 1e6).toFixed(1)} MB`);
