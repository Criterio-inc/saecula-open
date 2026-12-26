// Vem en person är, kända furstar som spelets egna. Ren läsning; används av reglerna och av gränssnittet.
import type { Scenario, World } from '../../../data/worldSchema';
import { ageRange } from '../../calendar';

type Skills = Record<'administration' | 'diplomacy' | 'military', number>;
export interface PersonView { id: string; name: { sv: string; en: string }; house: string | null; female: boolean; birthDate: string | null; birthYear: number | null; skills: Skills | null; historical: boolean; alive: boolean }
export const roman = (n: number) => { let left = n, out = ''; for (const [value, sign] of [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']] as const) while (left >= value) { out += sign; left -= value; } return out; };

export function personOf(world: World, rulers: Pick<Scenario['rulers'], 'rulers'>, id: string | null | undefined): PersonView | null {
  const living = id ? world.rulers[id] : undefined; if (!id || !living) return null;
  if (living.person) {
    const { name, regnal, house, female, born, skills } = living.person, number = regnal && regnal > 1 ? ` ${roman(regnal)}` : '';
    return { id, name: { sv: name.sv + number, en: name.en + number }, house, female, birthDate: born, birthYear: Number(born.slice(0, 4)), skills, historical: false, alive: living.alive };
  }
  const known = rulers.rulers.find((r) => r.id === id);
  return known ? { id, name: known.name, house: known.dynasty, female: Boolean(known.female), birthDate: known.birthDate, birthYear: known.birthYear, skills: null, historical: true, alive: living.alive } : null;
}
export function personAge(world: World, rulers: Pick<Scenario['rulers'], 'rulers'>, id: string | null | undefined): [number, number] | null {
  const p = personOf(world, rulers, id); return p ? ageRange(world.date, p.birthDate, p.birthYear) : null;
}
/** Den som i praktiken styr: förmyndaren när regenten är barn. */
export function governor(world: World, countryId: string): string | null { const c = world.countries[countryId]; return c?.regentId ?? c?.rulerId ?? null; }
/** Kända personer får neutral förmåga (beslut i fas 2). Bara spelets egna personer har slumpade förmågor. */
export function skillsOf(world: World, scenario: Pick<Scenario, 'rulers' | 'balance'>, countryId: string): Skills {
  return world.rulers[governor(world, countryId) ?? '']?.person?.skills ?? scenario.balance.initialSkills;
}
/** Riken i samma union med samma levande kung. */
export function crownPartners(world: World, scenario: Pick<Scenario, 'countries'>, countryId: string): string[] {
  const union = scenario.countries.find((c) => c.id === countryId)?.union, ruler = world.countries[countryId]?.rulerId;
  return union && ruler ? scenario.countries.filter((c) => c.id !== countryId && c.union === union && world.countries[c.id]?.rulerId === ruler).map((c) => c.id) : [];
}
