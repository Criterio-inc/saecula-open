// Tunnar ut provinsorterna till ungefär målantalet utan att flytta några riksgränser: bara orter inom samma rike
// slås ihop, tätaste paret först. Inget rike förlorar sin sista ort och huvudstäder behålls.
// Kör: node --import tsx tools/map2/thin.ts [mål]  →  data/map2/thinning.json
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { km, loadSeeds } from './check-seeds';
import { CAPITAL_TOWNS } from './capitals';

const root = fileURLToPath(new URL('../../', import.meta.url));
const target = Number(process.argv[2] ?? 760);
const capitals = CAPITAL_TOWNS;

const { seeds, errors } = loadSeeds();
if (errors.length) throw new Error(errors.join('\n'));
const alive = new Set(seeds.map((s) => s.id));
const byId = new Map(seeds.map((s) => [s.id, s]));
const perOwner = new Map<string, number>();
for (const s of seeds) perOwner.set(s.owner, (perOwner.get(s.owner) ?? 0) + 1);
const merged: { id: string; into: string; km: number }[] = [];

// Alla par inom samma rike, närmast först.
const pairs: [number, string, string][] = [];
for (let a = 0; a < seeds.length; a++) for (let b = a + 1; b < seeds.length; b++) {
  const s = seeds[a]!, t = seeds[b]!;
  if (s.owner !== t.owner) continue;
  const d = km(s.lonLat, t.lonLat);
  if (d < 160) pairs.push([d, s.id, t.id]);
}
pairs.sort((p, q) => p[0] - q[0]);

const crowd = (id: string) => {
  const s = byId.get(id)!;
  let best = Infinity;
  for (const other of alive) if (other !== id) best = Math.min(best, km(s.lonLat, byId.get(other)!.lonLat));
  return best;
};
for (const [d, a, b] of pairs) {
  if (alive.size <= target) break;
  if (!alive.has(a) || !alive.has(b)) continue;
  const sa = byId.get(a)!, sb = byId.get(b)!;
  if ((perOwner.get(sa.owner) ?? 0) <= 1) continue;
  const protectA = capitals.has(sa.town), protectB = capitals.has(sb.town);
  if (protectA && protectB) continue;
  // Ta bort den som står tätast, men aldrig en huvudstad.
  const drop = protectA ? b : protectB ? a : crowd(a) < crowd(b) ? a : b;
  const keep = drop === a ? b : a;
  alive.delete(drop);
  perOwner.set(sa.owner, perOwner.get(sa.owner)! - 1);
  merged.push({ id: drop, into: keep, km: Math.round(d) });
}

writeFileSync(join(root, 'data/map2/thinning.json'), JSON.stringify({
  note: 'Orter som slagits ihop med en närliggande ort i samma rike för att nå cirka 760 provinser. Källfilerna är orörda; generatorn hoppar över dessa.',
  target, kept: alive.size, merged,
}, null, 1) + '\n');
const regions = new Map<string, number>();
for (const id of alive) { const r = byId.get(id)!.region; regions.set(r, (regions.get(r) ?? 0) + 1); }
console.log(`kvar ${alive.size} av ${seeds.length}: ${[...regions].map(([r, n]) => `${r} ${n}`).join(', ')}; största sammanslagningsavstånd ${Math.max(...merged.map((m) => m.km))} km`);
