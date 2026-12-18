// Kontrollerar provinsorterna i data/map2/seeds-*.json. Se docs/map2/ORTER.md.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { z } from 'zod';
import { contains, geometryBounds, type MultiPolygon, type Point } from '../../src/sim/geometry';

const root = fileURLToPath(new URL('../../', import.meta.url));
const idPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const name = z.strictObject({ sv: z.string().min(1), en: z.string().min(1) });
const seedFile = z.strictObject({
  region: z.enum(['norr-ost', 'vast', 'mitt', 'sydost']),
  countries: z.array(z.strictObject({ id: z.string().regex(idPattern), name, color: z.string().regex(/^#[0-9a-f]{6}$/i), note: z.string().min(1) })),
  provinces: z.array(z.strictObject({
    id: z.string().regex(idPattern),
    name,
    town: z.string().min(1),
    lonLat: z.tuple([z.number().min(-25).max(65), z.number().min(15).max(72)]),
    owner: z.string().regex(idPattern),
    confidence: z.enum(['hög', 'medel', 'låg']),
    note: z.string().min(1).optional(),
  }).refine((p) => p.confidence === 'hög' || p.note, { message: 'note krävs vid medel och låg' })),
});
export type SeedFile = z.infer<typeof seedFile>;
export type Seed = SeedFile['provinces'][number] & { region: SeedFile['region'] };

export function loadSeeds(): { files: SeedFile[]; seeds: Seed[]; errors: string[] } {
  const dir = join(root, 'data/map2');
  const errors: string[] = [];
  const files: SeedFile[] = [];
  for (const file of readdirSync(dir).filter((f) => /^seeds-.*\.json$/.test(f)).sort()) {
    const parsed = seedFile.safeParse(JSON.parse(readFileSync(join(dir, file), 'utf8')));
    if (!parsed.success) { errors.push(`${file}: ${parsed.error.issues.slice(0, 8).map((i) => `${i.path.join('.')} ${i.message}`).join('; ')}`); continue; }
    files.push(parsed.data);
  }
  return { files, seeds: files.flatMap((f) => f.provinces.map((p) => ({ ...p, region: f.region }))), errors };
}

export function km(a: Point, b: Point): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b[1] - a[1]) * r) / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(((b[0] - a[0]) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function main(): void {
  const { files, seeds, errors } = loadSeeds();
  const warnings: string[] = [];
  const known = new Set<string>((JSON.parse(readFileSync(join(root, 'data/countries.json'), 'utf8')) as { id: string }[]).map((c) => c.id));
  const added = new Map<string, string>();
  for (const f of files) for (const c of f.countries) {
    if (known.has(c.id)) errors.push(`${f.region}: riket ${c.id} finns redan i countries.json`);
    if (added.has(c.id)) errors.push(`${f.region}: riket ${c.id} definieras också i ${added.get(c.id)}`);
    added.set(c.id, f.region);
  }
  const ids = new Map<string, string>();
  for (const s of seeds) {
    if (ids.has(s.id)) errors.push(`dubblett-id ${s.id} (${ids.get(s.id)} och ${s.region})`);
    ids.set(s.id, s.region);
    if (!known.has(s.owner) && !added.has(s.owner)) errors.push(`${s.id}: okänd ägare ${s.owner}`);
  }

  // Land: Natural Earth 10 m, med 5 km tolerans för kuststäder.
  const land = (JSON.parse(readFileSync(join(root, 'tools/sources/natural-earth/ne_10m_land.geojson'), 'utf8')).features as { geometry: { type: string; coordinates: unknown } }[])
    .flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as MultiPolygon)
    .map((polygon) => ({ polygon, bounds: geometryBounds([polygon]) }));
  for (const s of seeds) {
    const p = s.lonLat;
    const near = land.filter(({ bounds: b }) => p[0] >= b[0] - 0.2 && p[0] <= b[2] + 0.2 && p[1] >= b[1] - 0.2 && p[1] <= b[3] + 0.2);
    if (near.some(({ polygon }) => contains(p, [polygon]))) continue;
    let best = Infinity;
    for (const { polygon } of near) for (const q of polygon[0]!) best = Math.min(best, km(p, q));
    if (best > 5) errors.push(`${s.id} (${s.town}) ligger i havet, ${best === Infinity ? 'långt' : Math.round(best) + ' km'} från land`);
    else warnings.push(`${s.id} (${s.town}) ligger ${best.toFixed(1)} km utanför kustlinjen, godtas`);
  }

  // Avstånd mellan orter.
  const nearest: number[] = [];
  for (const a of seeds) {
    let best = Infinity, other = '';
    for (const b of seeds) if (a !== b) { const d = km(a.lonLat, b.lonLat); if (d < best) { best = d; other = b.id; } }
    nearest.push(best);
    if (best < 25 && a.id < other) errors.push(`${a.id} och ${other} ligger bara ${best.toFixed(0)} km isär`);
  }
  nearest.sort((x, y) => x - y);

  const byRegion = new Map<string, number>();
  for (const s of seeds) byRegion.set(s.region, (byRegion.get(s.region) ?? 0) + 1);
  const byOwner = new Map<string, number>();
  for (const s of seeds) byOwner.set(s.owner, (byOwner.get(s.owner) ?? 0) + 1);
  console.log(`orter ${seeds.length}: ${[...byRegion].map(([r, n]) => `${r} ${n}`).join(', ')}`);
  console.log(`nya riken ${added.size}, ägare ${byOwner.size}`);
  if (nearest.length) console.log(`avstånd till närmaste ort: median ${nearest[nearest.length >> 1]!.toFixed(0)} km, 10 % ${nearest[Math.floor(nearest.length * 0.1)]!.toFixed(0)} km, 90 % ${nearest[Math.floor(nearest.length * 0.9)]!.toFixed(0)} km`);
  console.log(`säkerhet: ${['hög', 'medel', 'låg'].map((c) => `${c} ${seeds.filter((s) => s.confidence === c).length}`).join(', ')}`);
  if (process.argv.includes('--owners')) console.log([...byOwner].sort((a, b) => b[1] - a[1]).map(([o, n]) => `${o}:${n}`).join(' '));
  for (const w of warnings) console.log(`varning: ${w}`);
  for (const e of errors) console.log(`FEL: ${e}`);
  if (errors.length) process.exitCode = 1;
  else console.log('inga fel');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
