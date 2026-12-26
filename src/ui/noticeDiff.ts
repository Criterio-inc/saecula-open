// Notiser som pekar på kartan (fas 4): jämför två ögonblicksbilder av världen och plockar ut det som rör spelarens rike.
// Ren funktion utan DOM, så att den kan provas i node. Inga spelregler här, bara iakttagelser av det simuleringen redan gjort.
import type { World } from '../data/worldSchema';

export type NoticeKind = 'warAgainstUs' | 'warWe' | 'peace' | 'battleWon' | 'battleLost' | 'battle' | 'siegeWon' | 'siegeLost' | 'provinceGained' | 'provinceLost' | 'rebellion' | 'goal' | 'peaceOffer' | 'peaceWish' | 'diplomaticOffer' | 'newRuler' | 'heirBorn' | 'unionLeft' | 'year';
export interface Notice {
  key: string; kind: NoticeKind; date: string;
  /** Provinsen kartan flyger till, om det finns en. */
  provinceId: string | null;
  /** Det andra riket (fienden) eller målets id. */
  subject: string | null;
  /** Viktiga notiser pausar spelet och stannar tills spelaren stänger dem. */
  important: boolean;
}

const IMPORTANT = new Set<NoticeKind>(['warAgainstUs', 'rebellion', 'peaceOffer', 'peaceWish', 'diplomaticOffer']);

function notice(kind: NoticeKind, key: string, date: string, provinceId: string | null, subject: string | null): Notice {
  return { key, kind, date, provinceId, subject, important: IMPORTANT.has(kind) };
}

export function diffNotices(prev: World, next: World): Notice[] {
  const me = next.playerId;
  if (!me || prev.playerId !== me || next.military.exercise || next.date < prev.date) return [];
  const out: Notice[] = [], date = next.date;
  const home = (id: string | null) => (id ? next.ai.countries[id]?.home ?? null : null);

  for (const [id, war] of Object.entries(next.diplomacy.wars)) {
    if (prev.diplomacy.wars[id]) continue;
    const defending = war.defenders.includes(me), attacking = war.attackers.includes(me);
    if (!defending && !attacking) continue;
    const enemy = defending ? war.attacker : war.defender;
    out.push(notice(defending ? 'warAgainstUs' : 'warWe', `war:${id}`, date, war.target ?? home(enemy), enemy));
  }
  for (const [id, war] of Object.entries(prev.diplomacy.wars)) {
    // Ett avslutat krig ligger kvar i listan med slutdatum en tid, så freden syns på datumet och inte först när kriget städas bort.
    const after = next.diplomacy.wars[id];
    if (war.ended || (after && !after.ended)) continue;
    const defending = war.defenders.includes(me);
    if (!defending && !war.attackers.includes(me)) continue;
    const enemy = defending ? war.attacker : war.defender;
    out.push(notice('peace', `peace:${id}`, date, home(enemy), enemy));
  }

  // Bud som väntar på spelarens svar. Klockan stannar och lappen ligger kvar tills den har lästs.
  const known = new Set(prev.ai.peaceOffers.map((o) => o.id)), talks = new Set(prev.ai.diplomaticOffers.map((o) => o.id)), wishes = new Set(prev.diplomacy.peaceOffers.map((o) => o.warId));
  for (const o of next.ai.peaceOffers) if (o.to === me && !known.has(o.id)) out.push(notice('peaceOffer', `offer:${o.id}`, date, home(o.from), o.from));
  for (const o of next.diplomacy.peaceOffers) if (o.to === me && !wishes.has(o.warId)) out.push(notice('peaceWish', `wish:${o.warId}`, date, home(o.from), o.from));
  for (const o of next.ai.diplomaticOffers) if (o.to === me && !talks.has(o.id)) out.push(notice('diplomaticOffer', `talk:${o.id}`, date, home(o.from), o.from));

  const seen = new Set(prev.military.reports.map((r) => r.id));
  for (const r of next.military.reports) {
    if (seen.has(r.id) || (r.attacker !== me && r.defender !== me)) continue;
    const enemy = r.attacker === me ? r.defender : r.attacker;
    const kind: NoticeKind = r.kind === 'siege'
      ? (r.winner === me ? 'siegeWon' : 'siegeLost')
      : r.winner === me ? 'battleWon' : r.winner ? 'battleLost' : 'battle';
    out.push(notice(kind, `report:${r.id}`, date, r.location, enemy));
  }

  for (const [province, owner] of Object.entries(next.ownership)) {
    const before = prev.ownership[province];
    if (before === owner) continue;
    if (owner === me) out.push(notice('provinceGained', `gain:${province}:${date}`, date, province, before ?? null));
    else if (before === me) out.push(notice('provinceLost', `lose:${province}:${date}`, date, province, owner ?? null));
  }

  for (const [id, rebellion] of Object.entries(next.interior.rebellions)) {
    if (prev.interior.rebellions[id] || rebellion.countryId !== me || rebellion.ended) continue;
    out.push(notice('rebellion', `rebellion:${id}`, date, rebellion.provinceId, null));
  }

  // Hovet: ny härskare, en arvinge i vaggan, ett rike som lämnar unionen.
  const before = prev.countries[me], after = next.countries[me];
  if (before?.rulerId && after?.rulerId && before.rulerId !== after.rulerId) out.push(notice('newRuler', `ruler:${after.rulerId}`, date, home(me), after.rulerId));
  if (after?.heirId && before && !before.heirId && next.rulers[after.heirId]?.person?.born === date) out.push(notice('heirBorn', `heir:${after.heirId}`, date, home(me), after.heirId));
  for (const l of next.log) if (l.type === 'unionEnds' && l.countryId && l.countryId !== me && l.date > prev.date && before?.rulerId === prev.countries[l.countryId]?.rulerId) out.push(notice('unionLeft', `union:${l.countryId}`, date, home(l.countryId), l.countryId));

  const reached = new Set((prev.goals[me]?.completed ?? []).map((g) => g.id));
  for (const g of next.goals[me]?.completed ?? []) {
    if (!reached.has(g.id)) out.push(notice('goal', `goal:${g.id}`, date, null, g.id));
  }
  return out;
}
