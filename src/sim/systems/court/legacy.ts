// Sparade spel från före 0.5 bär med sig regler utan hov. De fortsätter som förut: ingen efterträder en död kung.
import type { Scenario, World } from '../../../data/worldSchema';
import type { SeededRandom } from '../../random';
import { personAge } from './people';
export function mortalityWithoutCourt(world: World, scenario: Scenario, random: SeededRandom) {
  const risks = scenario.balance.monthlyMortality;
  for (const { id } of scenario.rulers.rulers) {
    const living = world.rulers[id]; if (!living?.alive) continue; const age = personAge(world, scenario.rulers, id);
    if (random.next() >= (!age ? risks.unknownAge : age[0] < 40 ? risks.under40 : age[0] < 60 ? risks.under60 : age[0] < 75 ? risks.under75 : risks.older)) continue;
    living.alive = false; world.log.push({ date: world.date, type: 'rulerDeath', countryId: null, rulerId: id });
    for (const c of Object.values(world.countries)) {
      if (c.rulerId === id) { const heir = c.heirId && world.rulers[c.heirId]?.alive ? c.heirId : null; c.rulerId = heir; c.heirId = null; if (!heir) c.legitimacy = Math.max(0, c.legitimacy - 10); }
      if (c.regentId === id) c.regentId = null; if (c.heirId === id) c.heirId = null;
    }
  }
}
/** En sparfil får innehålla nya personer, men alla kända ska finnas kvar och varje hänvisning ska gå att följa. */
export function validCourt(incoming: World, world: World, scenario: Scenario): boolean {
  const known = new Set(scenario.rulers.rulers.map((r) => r.id)), court = scenario.rulers.court;
  if (Object.keys(world.rulers).some((id) => known.has(id) && !incoming.rulers[id])) return false;
  if (Object.entries(incoming.rulers).some(([id, p]) => known.has(id) === Boolean(p.person) || !court && p.person || p.person && p.person.born > incoming.date)) return false;
  if (Object.entries(incoming.court.line).some(([id, line]) => !incoming.countries[id] || line.some((l) => !incoming.rulers[l.id]))) return false;
  return Object.entries(incoming.court.decrees).every(([id, list]) => incoming.countries[id] && list.every((d) => court?.decrees.some((o) => o.id === d.id)));
}
