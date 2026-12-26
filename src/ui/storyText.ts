// Fyller i namnen i berättelserna: {ruler}, {previous}, {regent}, {place} och {realm}.
import type { World } from '../data/worldSchema';
import type { EventInstance } from '../data/eventSchema';
import { rulerCatalog } from '../data/scenario';
import { personOf } from '../sim/systems/court/people';
export function storyText(text: string, world: World, instance: Pick<EventInstance, 'countryId' | 'provinceId'>, locale: 'sv' | 'en', names: { place?: string; realm?: string }): string {
  if (!text.includes('{')) return text;
  const country = world.countries[instance.countryId], line = world.court.line[instance.countryId] ?? [], name = (id: string | null | undefined) => personOf(world, rulerCatalog, id)?.name[locale];
  const words: Record<string, string | undefined> = { ruler: name(country?.rulerId), previous: name(line.at(-2)?.id), regent: name(country?.regentId), ...names };
  const filled = text.replace(/\{(\w+)\}/g, (_, key: string) => words[key] ?? (locale === 'sv' ? 'någon' : 'someone'));
  return filled.charAt(0).toLocaleUpperCase(locale) + filled.slice(1);
}
