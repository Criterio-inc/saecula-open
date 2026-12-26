// Påbud: det härskaren lägger sin makt på. Ett per makt åt gången, i fem år.
import type { Scenario, World } from '../../../data/worldSchema';
import { afterDays } from '../diplomacy/rules';
import { refreshModifiers } from '../interior/rules';
export function decreeError(world: World, scenario: Scenario, countryId: string, id: string) {
  const court = scenario.rulers.court, decree = court?.decrees.find((d) => d.id === id), c = world.countries[countryId]; if (!decree || !c) return 'INVALID_COMMAND' as const;
  if ((world.court.decrees[countryId] ?? []).some((d) => d.expires > world.date && court!.decrees.find((o) => o.id === d.id)?.track === decree.track)) return 'LIMIT_REACHED' as const;
  return c.power[decree.track] < decree.power ? 'INSUFFICIENT_POWER' as const : null;
}
export function enactDecree(world: World, scenario: Scenario, countryId: string, id: string) {
  const error = decreeError(world, scenario, countryId, id); if (error) return error;
  const decree = scenario.rulers.court!.decrees.find((d) => d.id === id)!, c = world.countries[countryId]!;
  c.power[decree.track] -= decree.power; c.powerLedger.spent[decree.track] += decree.power;
  world.court.decrees[countryId] = [...(world.court.decrees[countryId] ?? []).filter((d) => d.expires > world.date), { id, expires: afterDays(world.date, decree.days) }];
  refreshModifiers(world, scenario, countryId); return null;
}
