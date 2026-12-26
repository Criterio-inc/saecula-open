// Arvsföljden: vem som dör, vem som tar över, och vem som väljs när ingen arvinge finns.
import type { Court } from '../../../data/courtSchema';
import type { Scenario, World } from '../../../data/worldSchema';
import type { SeededRandom } from '../../random';
import { refreshModifiers } from '../interior/rules';
import { raiseStory } from '../events';
import { enactDecree } from './decrees';
import { crownPartners, personAge, personOf } from './people';

const royalForms = ['feudal-monarchy', 'administrative-monarchy'], clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));
export const isRoyal = (world: World, id: string) => royalForms.includes(world.countries[id]?.government ?? '');
const pick = <T>(list: readonly T[], random: SeededRandom) => list[Math.min(list.length - 1, Math.floor(random.next() * list.length))]!;
const between = (random: SeededRandom, min: number, max: number) => min + Math.floor(random.next() * (max - min + 1));

/** Skapar en av spelets egna personer. Namnen kommer ur rikets namnförråd. */
export function makePerson(world: World, court: Court, random: SeededRandom, realm: string, age: [number, number], house: string | null = null): string {
  const pool = court.pools[court.realms[realm]?.pool ?? 'german']!, royal = isRoyal(world, realm) || court.realms[realm]?.pool === 'papal';
  const female = house !== null && royal && pool.f.length > 0 && !['arabic', 'turkic', 'tatar', 'persian', 'papal'].includes(court.realms[realm]?.pool ?? '') && random.next() < 0.15;
  const family = house ?? pick(pool.houses, random), first = pick(female ? pool.f : pool.m, random), years = between(random, ...age), skill = () => between(random, 1, 5);
  const month = age[1] === 0 ? world.date.slice(5) : `${String(between(random, 1, 12)).padStart(2, '0')}-${String(between(random, 1, 28)).padStart(2, '0')}`;
  const id = `p${world.court.nextId++}`, year = Number(world.date.slice(0, 4)) - years - (month > world.date.slice(5) ? 1 : 0);
  world.rulers[id] = { id, alive: true, person: { name: royal ? { ...first } : { sv: `${first.sv} ${family}`, en: `${first.en} ${family}` }, house: family, born: `${year}-${month}`, female, skills: { administration: skill(), diplomacy: skill(), military: skill() }, regnal: null, realm } };
  return id;
}
/** Sätter en person på tronen och skriver in hen i längden. */
export function accede(world: World, scenario: Scenario, random: SeededRandom, countryId: string, personId: string) {
  const court = scenario.rulers.court!, c = world.countries[countryId]!, living = world.rulers[personId]!.person;
  c.rulerId = personId; c.heirId = null; c.regentId = null;
  if (living && living.regnal === null && (isRoyal(world, countryId) || court.realms[countryId]?.pool === 'papal')) {
    const used = world.court.names[countryId] ??= {}, number = used[living.name.sv] ?? court.numerals[countryId]?.[living.name.sv] ?? 1;
    living.regnal = number; used[living.name.sv] = number + 1;
  }
  const line = world.court.line[countryId] ??= []; if (line.at(-1)?.id !== personId) line.push({ id: personId, since: world.date }); world.court.line[countryId] = line.slice(-80);
  const age = personAge(world, scenario.rulers, personId); if (age && age[0] < scenario.balance.adultAge && isRoyal(world, countryId)) c.regentId = makePerson(world, court, random, countryId, [32, 55]);
  world.log.push({ date: world.date, type: 'accession', countryId, rulerId: personId }); world.economyRevision++;
}
const available = (world: World, id: string | undefined) => (id && world.rulers[id]?.alive ? id : null);
/** Den som väljs när ingen arvinge finns: en känd person ur tiden om det går, annars någon ur en ny ätt. */
export function electHead(world: World, scenario: Scenario, random: SeededRandom, countryId: string): string {
  return available(world, scenario.rulers.court!.elected[countryId]) ?? makePerson(world, scenario.rulers.court!, random, countryId, isRoyal(world, countryId) ? [22, 42] : [38, 58]);
}
function succeed(world: World, scenario: Scenario, random: SeededRandom, countryId: string) {
  const c = world.countries[countryId]!, heir = available(world, c.heirId ?? undefined), royal = isRoyal(world, countryId);
  accede(world, scenario, random, countryId, heir ?? electHead(world, scenario, random, countryId));
  const child = Boolean(c.regentId);
  if (royal) { c.legitimacy = heir ? clamp(c.legitimacy * 0.6 + (child ? 12 : 26), 20, 90) : 35; if (!heir || child) c.stability = Math.max(-3, c.stability - 1); }
  else if (c.government === 'tribal' && !heir) c.legitimacy = clamp(c.legitimacy - 10, 20, 100);
  if (countryId === world.playerId) raiseStory(world, scenario, countryId, !royal ? 'election' : child ? 'minor' : heir ? 'succession' : 'contested');
}
/** Kungen över flera riken är död. Det främsta riket får sin efterträdare, de andra väljer själva. */
function succeedUnion(world: World, scenario: Scenario, random: SeededRandom, members: string[], senior: string) {
  succeed(world, scenario, random, senior);
  for (const id of members) if (id !== senior) { accede(world, scenario, random, id, world.countries[senior]!.rulerId!); raiseStory(world, scenario, id, 'crown'); }
}
function monthlyRisk(world: World, scenario: Scenario, id: string): number {
  const risk = scenario.balance.monthlyMortality, court = scenario.rulers.court!, age = personAge(world, scenario.rulers, id), end = court.lifespans[id];
  const base = !age ? risk.unknownAge : age[0] < 5 ? 0.002 : age[0] < 40 ? risk.under40 : age[0] < 60 ? risk.under60 : age[0] < 75 ? risk.under75 : risk.older;
  // Kända furstar lever ungefär så länge som de gjorde, men aldrig på dagen.
  return !end ? base : world.date.slice(0, 7) < (end.length === 4 ? `${end}-07` : end) ? base / 4 : 0.16;
}
function bury(world: World, scenario: Scenario, random: SeededRandom, dead: string, active: Set<string | null>) {
  world.rulers[dead]!.alive = false; world.log.push({ date: world.date, type: 'rulerDeath', countryId: null, rulerId: dead });
  const realms = scenario.countries.filter((c) => world.countries[c.id]?.rulerId === dead), done = new Set<string>();
  for (const c of Object.values(world.countries)) { if (c.heirId === dead) c.heirId = null; if (c.regentId === dead) c.regentId = active.has(c.id) ? makePerson(world, scenario.rulers.court!, random, c.id, [32, 55]) : null; }
  for (const { id, union } of realms) {
    if (done.has(id)) continue; if (!active.has(id)) { world.countries[id]!.rulerId = null; continue; }
    const members = union ? realms.filter((r) => r.union === union && active.has(r.id)).map((r) => r.id) : [], senior = union ? scenario.rulers.court!.unions[union]?.senior : undefined;
    if (members.length > 1 && senior && members.includes(senior)) { succeedUnion(world, scenario, random, members, senior); for (const m of members) done.add(m); } else succeed(world, scenario, random, id);
  }
}
/** En arvinge föds, eller utses hos stammarna. */
function heirs(world: World, scenario: Scenario, random: SeededRandom, active: Set<string | null>) {
  const court = scenario.rulers.court!;
  for (const { id } of scenario.countries) {
    const c = world.countries[id]!, tribal = c.government === 'tribal'; if (c.heirId || !c.rulerId || !active.has(id) || !tribal && !isRoyal(world, id) || court.childless.includes(c.rulerId)) continue;
    const ruler = personOf(world, scenario.rulers, c.rulerId), age = personAge(world, scenario.rulers, c.rulerId)?.[0] ?? 40;
    if (!ruler || !tribal && (age < 18 || age > (ruler.female ? 45 : 62)) || random.next() >= (tribal ? 1 / 24 : 1 / 45)) continue;
    const child = makePerson(world, court, random, id, tribal ? [18, 34] : [0, 0], ruler.house ?? ruler.name.sv);
    c.heirId = child; for (const other of crownPartners(world, scenario, id)) if (!world.countries[other]!.heirId) world.countries[other]!.heirId = child;
  }
}
function prune(world: World) {
  const keep = new Set(world.log.map((l) => l.rulerId));
  for (const [id, line] of Object.entries(world.court.line)) { if (id !== world.playerId) world.court.line[id] = line.slice(-3); for (const l of world.court.line[id]!) keep.add(l.id); }
  for (const c of Object.values(world.countries)) for (const id of [c.rulerId, c.regentId, c.heirId]) keep.add(id);
  for (const [id, p] of Object.entries(world.rulers)) if (p.person && !p.alive && !keep.has(id)) delete world.rulers[id];
}
export function initializeCourt(world: World, scenario: Scenario, random: SeededRandom) {
  const court = scenario.rulers.court; if (!court) return; const active = new Set(Object.values(world.ownership));
  for (const { id } of scenario.countries) {
    const c = world.countries[id]!; if (!active.has(id)) continue;
    if (!c.rulerId) {
      const royal = isRoyal(world, id), ruler = makePerson(world, court, random, id, royal || c.government === 'tribal' ? [24, 52] : [40, 60]); accede(world, scenario, random, id, ruler);
      if (royal && random.next() < 0.6) { const person = world.rulers[ruler]!.person!, age = Number(world.date.slice(0, 4)) - Number(person.born.slice(0, 4)); c.heirId = makePerson(world, court, random, id, [0, Math.max(1, age - 21)], person.house); }
    } else world.court.line[id] = [{ id: c.rulerId, since: world.date }];
    c.heirId ??= available(world, court.heirs[id]);
  }
  world.log = [];
}
export function courtMonth(world: World, scenario: Scenario, random: SeededRandom) {
  const court = scenario.rulers.court; if (!court || world.military.exercise) return; const active = new Set(Object.values(world.ownership));
  // Ett rike utan land har inget hov. Annars pekar det snart på människor som inte finns kvar, och spelet går inte att ladda.
  for (const c of Object.values(world.countries)) if (!active.has(c.id)) c.rulerId = c.regentId = c.heirId = null;
  const office = new Set<string>(); for (const c of Object.values(world.countries)) if (active.has(c.id)) for (const id of [c.rulerId, c.heirId, c.regentId]) if (id) office.add(id);
  for (const id of Object.keys(world.rulers).sort()) {
    if (!world.rulers[id]!.alive) continue;
    if (office.has(id)) { if (random.next() < monthlyRisk(world, scenario, id)) bury(world, scenario, random, id, active); }
    else { const end = court.lifespans[id]; if (world.rulers[id]!.person || end && end < world.date.slice(0, end.length)) world.rulers[id]!.alive = false; }
  }
  for (const { id } of scenario.countries) if (active.has(id) && !world.countries[id]!.rulerId) accede(world, scenario, random, id, electHead(world, scenario, random, id));
  heirs(world, scenario, random, active);
  for (const [id, list] of Object.entries(world.court.decrees)) if (list.some((d) => d.expires <= world.date)) { world.court.decrees[id] = list.filter((d) => d.expires > world.date); refreshModifiers(world, scenario, id); }
  if (world.ai.enabled) for (const id of active) if (id && (id !== world.playerId || world.ai.spectator)) for (const track of ['administration', 'diplomacy', 'military'] as const) {
    if (world.countries[id]!.power[track] < 380) continue; const options = court.decrees.filter((d) => d.track === track); enactDecree(world, scenario, id, options[(Number(world.date.slice(0, 4)) + id.length) % options.length]!.id);
  }
  if (world.date.slice(5, 7) === '01') prune(world);
}
