import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { mapSchema } from '../src/data/mapSchema';
import { loadGameConfig } from '../src/data/load';
import { loadCountryCatalog } from '../src/data/catalog';
import { validateScenarioData } from '../src/data/scenario';
import { worldSchema, type Scenario } from '../src/data/worldSchema';
import { createWorld } from '../src/sim/world';
import { WorldSession } from '../src/sim/session';
import { SeededRandom } from '../src/sim/random';
import { accede, courtMonth, makePerson } from '../src/sim/systems/court/succession';
import { crownPartners, personAge, personOf, skillsOf } from '../src/sim/systems/court/people';
import { validCourt } from '../src/sim/systems/court/legacy';
import { leaveUnion } from '../src/sim/systems/court/union';
import { startWar } from '../src/sim/systems/diplomacy/commands';
import { topologyFor } from '../src/sim/systems/military/topology';
import { encodeSave, decodeSave } from '../src/save/localSave';

const map = mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url), 'utf8'))), topology = topologyFor(map);
const base: Scenario = { ...validateScenarioData(), countries: loadCountryCatalog().countries, fingerprint: 'court-tests' };
function game(player = 'sweden', change?: (s: Scenario) => void) {
  const scenario = structuredClone(base); change?.(scenario); const g = new WorldSession(createWorld(loadGameConfig(), map, scenario), scenario, map);
  g.handle({ id: 1, type: 'chooseCountry', countryId: player }); g.handle({ id: 2, type: 'setAiMode', enabled: false, spectator: false }); return g;
}
/** Låter en viss person dö vid nästa månadsskifte. */
function kill(g: WorldSession, id: string) { g.scenario.rulers.court!.lifespans[id] = '1443-01'; for (let i = 0; i < 200 && g.world.rulers[id]!.alive; i++) courtMonth(g.world, g.scenario, new SeededRandom(i * 7919)); expect(g.world.rulers[id]!.alive).toBe(false); }
const age = (g: WorldSession, id: string) => personAge(g.world, g.scenario.rulers, id)?.[0] ?? -1;

describe('Hovet på nyårsdagen 1444', () => {
  it('ger varje rike med land en levande härskare med namn, titel och styrelsesätt', () => {
    const g = game(), owners = new Set(Object.values(g.world.ownership)); let own = 0;
    for (const id of owners) if (id) {
      const c = g.world.countries[id]!, person = personOf(g.world, g.scenario.rulers, c.rulerId); if (!person?.historical) own++;
      expect(person?.alive, id).toBe(true); expect(person!.name.sv.length, id).toBeGreaterThan(2); expect(c.government, id).not.toBeNull(); expect(g.scenario.rulers.court!.realms[id], id).toBeDefined();
    }
    expect(owners.size - 1 - own).toBeGreaterThan(130); expect(own).toBeGreaterThan(40);
  });
  it('håller isär belagda, allmänt kända och påhittade personer', () => {
    const g = game(), sverige = personOf(g.world, g.scenario.rulers, g.world.countries.sweden!.rulerId)!;
    expect(sverige.name.sv).toBe('Kristofer av Bayern'); expect(sverige.historical).toBe(true); expect(sverige.skills).toBeNull();
    const vlad = g.scenario.rulers.rulers.find((r) => r.id === 'vlad-ii-dracul')!; expect(vlad.source).toEqual([]); expect(vlad.notes[0]).toContain('Inte kontrollerad');
    expect(personOf(g.world, g.scenario.rulers, g.world.countries.ulm!.rulerId)!.historical).toBe(false);
  });
  it('ger samma hov för samma slumpfrö', () => { expect(JSON.stringify(game().world.rulers)).toBe(JSON.stringify(game().world.rulers)); });
});

describe('Riken som försvinner', () => {
  it('tömmer hovet i ett rike utan land, så att spelet går att spara och ladda efteråt', () => {
    const g = game(), c = g.world.countries.ulm!; c.heirId = makePerson(g.world, g.scenario.rulers.court!, new SeededRandom(5), 'ulm', [4, 4]);
    for (const p of Object.keys(g.world.ownership)) if (g.world.ownership[p] === 'ulm') { g.world.ownership[p] = 'france'; g.world.military.controllers[p] = 'france'; }
    courtMonth(g.world, g.scenario, new SeededRandom(1)); expect([c.rulerId, c.regentId, c.heirId]).toEqual([null, null, null]); g.world.events.pending = []; g.advance(400);
    for (const country of Object.values(g.world.countries)) for (const id of [country.rulerId, country.regentId, country.heirId]) if (id) expect(g.world.rulers[id], `${country.id} ${id}`).toBeDefined();
    const world = worldSchema.parse(JSON.parse(JSON.stringify(g.world))); expect(new WorldSession(createWorld(loadGameConfig(), map, g.scenario), g.scenario, map).handle({ id: 1, type: 'restore', world })).toBeNull();
  });
});

describe('Arvsföljden', () => {
  it('låter en känd arvinge ta över i lugn och ro', () => {
    const g = game('france'), c = g.world.countries.france!, stability = c.stability; expect(c.heirId).toBe('ludvig-xi'); kill(g, c.rulerId!);
    expect(c.rulerId).toBe('ludvig-xi'); expect(c.stability).toBe(stability); expect(c.legitimacy).toBeGreaterThanOrEqual(50); expect(g.world.events.pending[0]!.eventId).toBe('throne-heir'); expect(g.world.paused).toBe(true);
  });
  it('sätter ett barn på tronen med en förmyndare som styr tills barnet är vuxet', () => {
    const g = game('muscovy'), c = g.world.countries.muscovy!; kill(g, c.rulerId!); expect(c.rulerId).toBe('ivan-iii'); expect(age(g, c.rulerId!)).toBeLessThan(16);
    expect(c.regentId).not.toBeNull(); expect(skillsOf(g.world, g.scenario, 'muscovy')).toEqual(g.world.rulers[c.regentId!]!.person!.skills); expect(g.world.events.pending[0]!.eventId).toBe('throne-child');
  });
  it('väljer någon ur en ny ätt när ingen arvinge finns, och det kostar anseende', () => {
    const g = game('brandenburg'), c = g.world.countries.brandenburg!; c.heirId = null; kill(g, c.rulerId!); const next = personOf(g.world, g.scenario.rulers, c.rulerId)!;
    expect(next.historical).toBe(false); expect(c.legitimacy).toBe(35); expect(c.stability).toBe(-1); expect(age(g, next.id)).toBeGreaterThanOrEqual(21); expect(g.world.events.pending[0]!.eventId).toBe('throne-empty');
  });
  it('räknar ordningstal efter dem som redan har burit namnet', () => {
    const g = game(), court = g.scenario.rulers.court!, id = makePerson(g.world, court, new SeededRandom(5), 'sweden', [30, 30], 'Vasa'), p = g.world.rulers[id]!.person!;
    p.name = { sv: 'Karl', en: 'Charles' }; accede(g.world, g.scenario, new SeededRandom(1), 'sweden', id); expect(personOf(g.world, g.scenario.rulers, id)!.name.sv).toBe('Karl VIII');
  });
  it('låter arvingar födas, men aldrig hos en kung som historien känner som barnlös', () => {
    const g = game(); for (let i = 0; i < 120; i++) heirsOnly(g, i); const with_ = Object.values(g.world.countries).filter((c) => c.heirId).length;
    expect(with_).toBeGreaterThan(80); expect(g.world.countries.sweden!.heirId).toBeNull();
  });
  it('håller hovet levande i hundra år utan att sparfilen sväller', () => {
    const g = game(); for (let year = 1444; year < 1544; year++) for (let m = 1; m <= 12; m++) { g.world.date = `${year}-${String(m).padStart(2, '0')}-01`; courtMonth(g.world, g.scenario, new SeededRandom(year * 12 + m)); g.world.log = g.world.log.slice(-200); g.world.events.pending = []; }
    const owners = new Set(Object.values(g.world.ownership)); for (const id of owners) if (id) expect(g.world.countries[id]!.rulerId, id).not.toBeNull();
    expect(g.world.court.line.sweden!.length).toBeGreaterThan(2); expect(g.world.court.line.sweden!.length).toBeLessThan(15); expect(Object.keys(g.world.rulers).length).toBeLessThan(1400);
  });
});
function heirsOnly(g: WorldSession, seed: number) { const before = g.scenario.balance.monthlyMortality; g.scenario.balance.monthlyMortality = { under40: 0, under60: 0, under75: 0, older: 0, unknownAge: 0 }; g.scenario.rulers.court!.lifespans = {}; courtMonth(g.world, g.scenario, new SeededRandom(seed)); g.scenario.balance.monthlyMortality = before; }

describe('Kalmarunionen', () => {
  it('delar kung från start och försvarar varandra', () => {
    const g = game(); expect(crownPartners(g.world, g.scenario, 'sweden').sort()).toEqual(['denmark', 'norway']);
    expect(startWar(g.world, g.scenario, topology, 'sweden', 'denmark', 'none', null)).toBe('SHARED_CROWN');
    expect(startWar(g.world, g.scenario, topology, 'novgorod', 'sweden', 'none', null)).toBeNull(); const war = Object.values(g.world.diplomacy.wars)[0]!;
    expect(war.defenders).toEqual(expect.arrayContaining(['denmark', 'norway', 'sweden']));
  });
  it('låter Danmark få sin nya kung och Sverige välja', () => {
    const g = game(); kill(g, 'christopher-bavaria'); expect(g.world.countries.denmark!.rulerId).toBe('kristian-av-oldenburg'); expect(g.world.countries.sweden!.rulerId).toBe('kristian-av-oldenburg');
    const story = g.world.events.pending.find((e) => e.countryId === 'sweden')!; expect(story.eventId).toBe('union-throne-sweden'); expect(g.handle({ id: 9, type: 'chooseEvent', instanceId: story.id, optionId: 'a' })).toBeNull();
    expect(g.world.countries.sweden!.rulerId).toBe('karl-knutsson'); expect(crownPartners(g.world, g.scenario, 'sweden')).toEqual([]); expect(g.world.diplomacy.rivals.denmark).toBe('sweden');
    expect(startWar(g.world, g.scenario, topology, 'denmark', 'sweden', 'rival', null)).toBeNull();
  });
  it('håller ihop om riket hyllar samma kung', () => {
    const g = game(); kill(g, 'christopher-bavaria'); const story = g.world.events.pending.find((e) => e.countryId === 'sweden')!; g.handle({ id: 9, type: 'chooseEvent', instanceId: story.id, optionId: 'b' });
    expect(crownPartners(g.world, g.scenario, 'sweden')).toContain('denmark');
  });
  it('går att säga upp mitt i freden, mot ett pris', () => {
    const g = game(), c = g.world.countries.sweden!; c.power.diplomacy = 50; expect(g.handle({ id: 3, type: 'leaveUnion' })).toBe('INSUFFICIENT_POWER');
    c.power.diplomacy = 120; expect(g.handle({ id: 4, type: 'leaveUnion' })).toBeNull(); expect(c.power.diplomacy).toBe(20); expect(c.stability).toBe(-1); expect(c.legitimacy).toBe(40); expect(c.rulerId).toBe('karl-knutsson');
    expect(g.handle({ id: 5, type: 'leaveUnion' })).toBe('INVALID_DIPLOMACY'); expect(crownPartners(g.world, g.scenario, 'denmark')).toEqual(['norway']);
  });
  it('släpper inte det främsta riket ur unionen och berättar för en dansk spelare', () => {
    const g = game('denmark'); g.world.countries.denmark!.power.diplomacy = 300; expect(g.handle({ id: 3, type: 'leaveUnion' })).toBe('INVALID_DIPLOMACY'); kill(g, 'christopher-bavaria');
    expect(g.world.events.pending.map((e) => e.countryId).sort()).toEqual(['denmark', 'norway', 'sweden']);
    g.handle({ id: 4, type: 'setAiMode', enabled: true, spectator: false }); const c = g.world.countries.sweden!; c.power.diplomacy = 200; expect(leaveUnion(g.world, g.scenario, new SeededRandom(2), 'sweden')).toBeNull();
    const first = g.world.events.pending.find((e) => e.countryId === 'denmark')!; expect(first.eventId).toBe('throne-empty'); g.handle({ id: 5, type: 'chooseEvent', instanceId: first.id, optionId: 'c' }); g.advance(1);
    const lost = g.world.events.pending.find((e) => e.countryId === 'denmark')!; expect(lost.eventId).toBe('union-broken'); g.handle({ id: 6, type: 'chooseEvent', instanceId: lost.id, optionId: 'a' }); expect(g.world.diplomacy.rivals.denmark).toBe('sweden');
  });
});

describe('Påbud', () => {
  it('kostar makt, verkar i fem år och tar slut', () => {
    const g = game(), c = g.world.countries.sweden!, tax = c.modifiers.tax; c.power.administration = 150; expect(g.handle({ id: 3, type: 'enactDecree', decreeId: 'land-survey' })).toBe('INSUFFICIENT_POWER');
    c.power.administration = 260; expect(g.handle({ id: 4, type: 'enactDecree', decreeId: 'land-survey' })).toBeNull(); expect(c.power.administration).toBe(60); expect(c.modifiers.tax - tax).toBeCloseTo(0.08);
    c.power.administration = 400; expect(g.handle({ id: 5, type: 'enactDecree', decreeId: 'royal-justice' })).toBe('LIMIT_REACHED'); expect(g.handle({ id: 6, type: 'enactDecree', decreeId: 'finns-inte' })).toBe('INVALID_COMMAND');
    g.world.date = '1449-02-01'; courtMonth(g.world, g.scenario, new SeededRandom(3)); expect(c.modifiers.tax - tax).toBeCloseTo(0); expect(g.world.court.decrees.sweden).toEqual([]);
  });
});

describe('Sparfilen', () => {
  it('bär med sig hovet, kungalängden och påbuden', async () => {
    const g = game(); g.world.countries.sweden!.power.military = 300; g.handle({ id: 3, type: 'enactDecree', decreeId: 'war-drills' }); kill(g, 'christopher-bavaria'); const copy = await decodeSave(await encodeSave(worldSchema.parse(g.world)));
    expect(copy.court).toEqual(g.world.court); expect(copy.rulers).toEqual(g.world.rulers); expect(validCourt(copy, game().world, g.scenario)).toBe(true);
    const broken = structuredClone(copy); broken.court.line.sweden!.push({ id: 'ingen', since: '1444-01-01' }); expect(validCourt(broken, game().world, g.scenario)).toBe(false);
    const missing = structuredClone(copy); delete missing.rulers['karl-knutsson']; expect(validCourt(missing, game().world, g.scenario)).toBe(false);
  });
  it('låter ett spel från före hovet fortsätta med sina gamla regler', () => {
    const g = game('sweden', (s) => { s.rulers.court = null; }), old = JSON.parse(JSON.stringify(g.world)) as Record<string, unknown>; delete old.court; const world = worldSchema.parse(old);
    expect(world.court.line).toEqual({}); expect(g.world.countries.ulm!.rulerId).toBeNull(); expect(validCourt(world, g.world, g.scenario)).toBe(true); g.advance(62); expect(g.world.countries.ulm!.rulerId).toBeNull();
  });
});
