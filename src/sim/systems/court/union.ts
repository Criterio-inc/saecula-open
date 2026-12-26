// Kalmarunionen: ett rike kan välja egen kung när tronen är tom, eller säga upp den gemensamma kungen mitt i freden.
import type { Scenario, World } from '../../../data/worldSchema';
import type { SeededRandom } from '../../random';
import { changeRelation } from '../diplomacy/rules';
import { accede, electHead } from './succession';
import { crownPartners } from './people';
export const LEAVE_POWER = 100;
export const seniorOf = (scenario: Scenario, id: string) => scenario.rulers.court?.unions[scenario.countries.find((c) => c.id === id)?.union ?? '']?.senior;
/** Riket väljer en egen kung. Unionens främsta rike glömmer det inte. */
export function ownCrown(world: World, scenario: Scenario, random: SeededRandom, id: string) {
  const senior = seniorOf(scenario, id), partners = crownPartners(world, scenario, id), c = world.countries[id]!; if (!senior || senior === id || !partners.includes(senior)) return;
  accede(world, scenario, random, id, electHead(world, scenario, random, id)); c.legitimacy = 50;
  world.log.push({ date: world.date, type: 'unionEnds', countryId: id, rulerId: c.rulerId });
  changeRelation(world, senior, id, -50, -20);
  if (senior === world.playerId && !world.ai.spectator) world.events.countries[senior]!.flags['crown-lost'] = world.date; else world.diplomacy.rivals[senior] ??= id;
  world.diplomacy.revision++;
}
export function leaveUnionError(world: World, scenario: Scenario, id: string) {
  const senior = seniorOf(scenario, id); if (!senior || senior === id || !crownPartners(world, scenario, id).includes(senior)) return 'INVALID_DIPLOMACY' as const;
  if (Object.values(world.diplomacy.wars).some((w) => !w.ended && [...w.attackers, ...w.defenders].includes(id))) return 'AT_WAR' as const;
  return world.countries[id]!.power.diplomacy < LEAVE_POWER ? 'INSUFFICIENT_POWER' as const : null;
}
export function leaveUnion(world: World, scenario: Scenario, random: SeededRandom, id: string) {
  const error = leaveUnionError(world, scenario, id); if (error) return error; const c = world.countries[id]!;
  c.power.diplomacy -= LEAVE_POWER; c.powerLedger.spent.diplomacy += LEAVE_POWER; ownCrown(world, scenario, random, id); c.stability = Math.max(-3, c.stability - 1); c.legitimacy = 40; return null;
}
