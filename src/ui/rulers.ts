// Vem som sitter på tronen, med namn, titel och förmågor. En enda ingång för raden, panelerna och korten.
import { balance, rulerCatalog } from '../data/scenario';
import type { PowerKind, World } from '../data/worldSchema';
import { personAge, personOf, skillsOf } from '../sim/systems/court/people';
import type { Sitter } from './Portrait';
import type { TextKey } from './i18n';

const REPUBLICS = ['merchant-republic', 'noble-republic', 'council-republic'], CIVIC = ['mayor', 'schultheiss', 'landammann', 'gonfaloniere', 'rector', 'elder', 'doge', 'posadnik', 'leader', 'voivode', 'archbishop'];
/** Titeln följer riket, men byter om riket byter styrelsesätt. */
export function titleOf(world: World, countryId: string): string {
  const base = rulerCatalog.court?.realms[countryId]?.title ?? 'lord', republic = REPUBLICS.includes(world.countries[countryId]?.government ?? '');
  return republic === CIVIC.includes(base) || !republic && ['archbishop', 'leader'].includes(base) ? base : republic ? 'leader' : 'prince';
}
export const titleKey = (title: string, female: boolean) => (female && !['duchess', 'chief', 'mayor', 'elder', 'sultan', 'khan', 'bey', 'shah'].includes(title) ? `title_f_${title}` : `title_${title}`) as TextKey;
export interface RulerView { id: string | null; name: { sv: string; en: string } | null; dynasty: string | null; female: boolean; historical: boolean; age: [number, number] | null; title: string; skills: Record<PowerKind, number>; sitter: Sitter | null }
export function personView(world: World, countryId: string, id: string | null | undefined, color: string, role: 'ruler' | 'heir' | 'regent' = 'ruler'): RulerView {
  const p = personOf(world, rulerCatalog, id), age = personAge(world, rulerCatalog, id), title = titleOf(world, countryId);
  return { id: p?.id ?? null, name: p?.name ?? null, dynasty: p?.house ?? null, female: p?.female ?? false, historical: p?.historical ?? false, age, title, skills: p?.skills ?? balance.initialSkills,
    sitter: p ? { id: p.id, age: age?.[0] ?? null, female: p.female, title: role === 'ruler' ? title : role === 'heir' ? 'lord' : 'leader', pool: rulerCatalog.court?.realms[countryId]?.pool ?? 'german', color } : null };
}
export function rulerOf(world: World, countryId: string, color = '#7d4a3a'): RulerView {
  return { ...personView(world, countryId, world.countries[countryId]?.rulerId, color), skills: skillsOf(world, { rulers: rulerCatalog, balance }, countryId) };
}
