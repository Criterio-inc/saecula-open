// Packar ihop det som kartritaren behöver för hela kartan: land, sjöar, floder, provinser med ägarfärg och huvudorter.
// Kör efter generate.ts: node --max-old-space-size=8192 --import tsx tools/map2/render-data.ts  →  public/map2/render.json
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import clipping from 'polygon-clipping';
import { albers, ATLAS_PROJECTION } from '../../src/sim/albers';
import { simplifyLine, type MultiPolygon, type Point } from '../../src/sim/geometry';
import { CAPITAL_TOWNS } from './capitals';
import { isHistoricalLake } from './lakes';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = (name: string) => join(root, 'tools/sources/natural-earth', `${name}.geojson`);
const projection = albers(ATLAS_PROJECTION);
interface Feature { properties: Record<string, any>; geometry: { type: string; coordinates: any } }
const features = (name: string): Feature[] => JSON.parse(readFileSync(source(name), 'utf8')).features;
const polygonsOf = (f: Feature): MultiPolygon => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : []);
const box: MultiPolygon = [[[[-60, 0], [130, 0], [130, 86], [-60, 86], [-60, 0]]]];
const round = (p: Point): Point => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10];
const project = (g: MultiPolygon, tolerance: number): MultiPolygon => g
  .map((polygon) => polygon.map((ring) => simplifyLine(ring.map((p) => round(projection.project(p))), tolerance)).filter((ring) => ring.length >= 4))
  .filter((polygon) => polygon.length);

const atlas = JSON.parse(readFileSync(join(root, 'data/map2/atlas.json'), 'utf8'));
const countries = [...JSON.parse(readFileSync(join(root, 'data/countries.json'), 'utf8')), ...atlas.countries] as { id: string; name: { sv: string }; color: string }[];
const palette = JSON.parse(readFileSync(join(root, 'data/map2/palette.json'), 'utf8')) as Record<string, string>;
const used = new Set<string>(atlas.provinces.map((p: { owner: string }) => p.owner));

const land = features('ne_10m_land').flatMap((f) => clipping.intersection(polygonsOf(f) as any, box as any) as MultiPolygon);
const lakes = features('ne_10m_lakes').filter(isHistoricalLake)
  .flatMap((f) => clipping.intersection(polygonsOf(f) as any, box as any) as MultiPolygon);
const rivers = features('ne_10m_rivers_lake_centerlines')
  .filter((f) => (f.properties.scalerank ?? 99) <= 7 && f.properties.featurecla !== 'Lake Centerline')
  .flatMap((f) => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.type === 'MultiLineString' ? f.geometry.coordinates : []) as Point[][])
  .filter((line) => line.some(([lon, lat]) => lon > -45 && lon < 90 && lat > 2 && lat < 84));

// Huvudort per rike: en känd huvudstad om riket har en, annars rikets första ort.
const firstTown = new Map<string, string>();
for (const p of atlas.provinces) if (!firstTown.has(p.owner) || CAPITAL_TOWNS.has(p.town)) if (!CAPITAL_TOWNS.has(firstTown.get(p.owner) ?? '')) firstTown.set(p.owner, p.town);

const output = {
  projection: atlas.projection,
  frame: atlas.frame,
  realms: countries.filter((c) => used.has(c.id)).map((c) => ({ id: c.id, name: c.name.sv, color: palette[c.id] ?? c.color, capital: firstTown.get(c.id) })),
  provinces: atlas.provinces.map((p: any) => ({ id: p.id, name: p.name.sv, town: p.town, owner: p.owner, center: p.center, geometry: p.geometry })),
  land: project(land, 0.8),
  lakes: project(lakes, 0.8),
  rivers: rivers.map((line) => simplifyLine(line.map((p) => round(projection.project(p))), 0.8)),
};
mkdirSync(join(root, 'public/map2'), { recursive: true });
const text = JSON.stringify(output);
writeFileSync(join(root, 'public/map2/render.json'), text);
console.log(`public/map2/render.json ${(text.length / 1e6).toFixed(1)} MB: ${output.provinces.length} provinser, ${output.realms.length} riken`);
