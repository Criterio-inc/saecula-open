// Årsbokslutet: rikets siffror den första januari och det som hände under året. Ren läsning av världen, inga regler.
import type { World } from '../data/worldSchema';

export interface YearFigures { lands: number; people: number; levels: number; soldiers: number; treasury: number; prestige: number; rank: number; realms: number }
export type YearLine = { date: string; kind: 'won' | 'lost' | 'draw' | 'war' | 'peace' | 'ruler' | 'choice' | 'union'; other: string | null; place: string | null; event?: { id: string; option: string } };
export interface YearBook { year: number; countryId: string; start: YearFigures | null; end: YearFigures; lines: YearLine[] }

const levelsOf = (world: World, id: string) => { const d = world.provinces[id]?.development; return d ? d.tax + d.production + d.manpower : 0; };
export function figures(world: World, me: string): YearFigures {
  const size: Record<string, number> = {}; let lands = 0, people = 0;
  for (const [id, owner] of Object.entries(world.ownership)) { if (!owner) continue; size[owner] = (size[owner] ?? 0) + levelsOf(world, id); if (owner === me) { lands++; people += world.provinces[id]?.population ?? 0; } }
  const mine = size[me] ?? 0, all = Object.values(size);
  return { lands, people, levels: mine, soldiers: Object.values(world.military.formations).filter((f) => f.owner === me && f.kind === 'army').reduce((n, f) => n + f.units.reduce((m, u) => m + u.strength, 0), 0), treasury: world.countries[me]!.treasury, prestige: Math.round(world.countries[me]!.prestige), rank: all.filter((n) => n > mine).length + 1, realms: all.length };
}
/** Boken för året som just gått. `world` är läget efter nyår. */
export function writeYear(world: World, me: string, year: number, start: YearFigures | null): YearBook {
  const within = (date: string) => date.startsWith(`${year}-`), lines: YearLine[] = [];
  for (const r of world.military.reports) if (within(r.ended) && (r.attacker === me || r.defender === me)) lines.push({ date: r.ended, kind: r.winner === me ? 'won' : r.winner ? 'lost' : 'draw', other: r.attacker === me ? r.defender : r.attacker, place: r.location });
  for (const w of Object.values(world.diplomacy.wars)) { if (w.attacker !== me && w.defender !== me) continue; const other = w.attacker === me ? w.defender : w.attacker; if (within(w.started)) lines.push({ date: w.started, kind: 'war', other, place: null }); if (w.ended && within(w.ended)) lines.push({ date: w.ended, kind: 'peace', other, place: null }); }
  for (const l of world.log) if (within(l.date) && l.countryId === me) { if (l.type === 'accession') lines.push({ date: l.date, kind: 'ruler', other: l.rulerId ?? null, place: null }); if (l.type === 'unionEnds') lines.push({ date: l.date, kind: 'union', other: null, place: null }); }
  for (const h of world.events.history) if (h.countryId === me && h.optionId && within(h.date)) lines.push({ date: h.date, kind: 'choice', other: null, place: null, event: { id: h.eventId, option: h.optionId } });
  lines.sort((a, b) => a.date.localeCompare(b.date));
  // Ett krigsår kan ha många slag: krig, fred och tronskiften står alltid kvar, slagen fylls på med de senaste.
  const weight = (l: YearLine) => (['war', 'peace', 'ruler', 'union'].includes(l.kind) ? 2 : l.kind === 'choice' ? 1 : 0), keep = new Set([...lines].sort((a, b) => weight(b) - weight(a) || b.date.localeCompare(a.date)).slice(0, 9));
  return { year, countryId: me, start, end: figures(world, me), lines: lines.filter((l) => keep.has(l)) };
}
