import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { mapSchema } from '../src/data/mapSchema';
import { loadGameConfig } from '../src/data/load';
import { loadCountryCatalog } from '../src/data/catalog';
import { validateScenarioData } from '../src/data/scenario';
import { createWorld } from '../src/sim/world';
import { WorldSession } from '../src/sim/session';
import { diffNotices } from '../src/ui/noticeDiff';
import type { World } from '../src/data/worldSchema';

const map = mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url), 'utf8')));
const scenario = { ...validateScenarioData(), countries: loadCountryCatalog().countries, fingerprint: 'test-notices' };
function game() { const g = new WorldSession(createWorld(loadGameConfig(), map, scenario), scenario, map); g.world.ai.enabled = false; g.handle({ id: 1, type: 'chooseCountry', countryId: 'sweden' }); return g; }
const copy = (w: World) => structuredClone(w);

describe('Map notices', () => {
  it('says nothing when nothing happened to the player', () => {
    const g = game(), before = copy(g.world);
    g.advance(3);
    expect(diffNotices(before, g.world)).toEqual([]);
  });

  it('reports a war declared on the player as important and pointing to a place', () => {
    const g = game(), before = copy(g.world), after = copy(g.world), war = Object.values(after.diplomacy.wars)[0];
    after.diplomacy.wars['w-test'] = { ...(war ?? {}), id: 'w-test', attacker: 'denmark', defender: 'sweden', attackers: ['denmark'], defenders: ['sweden'], target: 'gotland' } as never;
    const notices = diffNotices(before, after);
    expect(notices).toEqual([expect.objectContaining({ kind: 'warAgainstUs', subject: 'denmark', provinceId: 'gotland', important: true })]);
  });

  it('reports lost provinces, rebellions and reached goals', () => {
    const g = game(), before = copy(g.world), after = copy(g.world);
    const home = Object.keys(after.ownership).find((p) => after.ownership[p] === 'sweden')!;
    after.ownership[home] = 'denmark';
    after.interior.rebellions['r-test'] = { id: 'r-test', countryId: 'sweden', provinceId: home, group: null, demand: 'autonomy', targetCountryId: null, started: after.date, ended: null, outcome: null, occupationDays: 0, initialStrength: 1000 };
    after.goals.sweden!.completed.push({ id: 'common-grow', date: after.date });
    const kinds = diffNotices(before, after).map((n) => n.kind).sort();
    expect(kinds).toEqual(['goal', 'provinceLost', 'rebellion']);
  });

  it('stays quiet after a load or a change of realm', () => {
    const g = game(), before = copy(g.world), after = copy(g.world);
    after.playerId = 'denmark';
    after.goals.denmark!.completed.push({ id: 'common-grow', date: after.date });
    expect(diffNotices(before, after)).toEqual([]);
  });

  it('stops the live clock on the day a war is declared on the player', () => {
    const g = new WorldSession(createWorld(loadGameConfig(), map, scenario), scenario, map);
    g.handle({ id: 1, type: 'chooseCountry', countryId: 'sweden' });
    g.world.paused = false;
    let id = 2;
    for (let i = 0; i < 60; i++) {
      const error = g.handle({ id: id++, type: 'advanceDays', days: 30 });
      if (error === 'EVENT_PENDING') { const p = g.world.events.pending.find((e) => e.countryId === 'sweden')!; const event = scenario.events.events.find((e) => e.id === p.eventId)!; g.handle({ id: id++, type: 'chooseEvent', instanceId: p.id, optionId: event.options[0]!.id } as never); }
      if (g.world.events.pending.some((e) => e.countryId === 'sweden')) { const p = g.world.events.pending.find((e) => e.countryId === 'sweden')!; const event = scenario.events.events.find((e) => e.id === p.eventId)!; g.handle({ id: id++, type: 'chooseEvent', instanceId: p.id, optionId: event.options[0]!.id } as never); }
      if (g.world.paused && !g.world.events.pending.some((e) => e.countryId === 'sweden') && (Object.values(g.world.diplomacy.wars).some((w) => w.defenders.includes('sweden') && w.started === g.world.date) || Object.values(g.world.interior.rebellions).some((r) => r.countryId === 'sweden' && r.started === g.world.date))) break;
      g.world.paused = false;
    }
    const against = Object.values(g.world.diplomacy.wars).filter((w) => w.defenders.includes('sweden'));
    const rising = Object.values(g.world.interior.rebellions).filter((r) => r.countryId === 'sweden' && !r.ended);
    expect(g.world.paused).toBe(true);
    expect(against.some((w) => w.started === g.world.date) || rising.some((r) => r.started === g.world.date)).toBe(true);
  }, 120000);
});
