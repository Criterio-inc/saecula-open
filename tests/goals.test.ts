import {quietStart} from './quietStart';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { mapSchema } from '../src/data/mapSchema';
import { loadGameConfig } from '../src/data/load';
import { loadCountryCatalog } from '../src/data/catalog';
import { validateScenarioData } from '../src/data/scenario';
import { createWorld } from '../src/sim/world';
import { WorldSession } from '../src/sim/session';
import { worldSchema } from '../src/data/worldSchema';
import { ledgerTreasury } from '../src/sim/systems/economy';
import { goalProgress, goalsFor, goalsMonth } from '../src/sim/systems/goals';

const map = mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url), 'utf8')));
const scenario = quietStart({ ...validateScenarioData(), countries: loadCountryCatalog().countries, fingerprint: 'test-goals' });
function game() { const g = new WorldSession(createWorld(loadGameConfig(), map, scenario), scenario, map); g.world.ai.enabled = false; g.handle({ id: 1, type: 'chooseCountry', countryId: 'sweden' }); return g; }

describe('Realm goals', () => {
  it('records a starting baseline for every realm and none completed', () => {
    const g = game();
    expect(Object.keys(g.world.goals).sort()).toEqual(Object.keys(g.world.countries).sort());
    expect(g.world.goals.sweden!.baseline.treasury).toBe(g.world.countries.sweden!.treasury);
    expect(Object.values(g.world.goals).every((s) => s.completed.length === 0)).toBe(true);
  });

  it('gives Sweden its own goals before the common ones', () => {
    const ids = goalsFor(scenario, 'sweden').map((goal) => goal.id);
    expect(ids[0]).toBe('sweden-gotland');
    expect(ids).toContain('common-grow');
    expect(goalsFor(scenario, 'dithmarschen').every((goal) => goal.id.startsWith('common-'))).toBe(true);
  });

  it('rewards a reached goal once at the month change and keeps the ledger exact', () => {
    const g = game(), sweden = g.world.countries.sweden!, prestige = sweden.prestige, military = sweden.power.military;
    expect(goalProgress(g.world, scenario, 'sweden').find((p) => p.goal.id === 'sweden-gotland')).toMatchObject({ done: false, current: 0, target: 1, provinces: ['gotland'] });
    g.world.ownership.gotland = 'sweden';
    g.world.military.controllers.gotland = 'sweden';
    const reached = goalsMonth(g.world, scenario).filter((r) => r.countryId === 'sweden').map((r) => r.goalId);
    expect(reached).toContain('sweden-gotland');
    expect(sweden.prestige).toBe(Math.min(100, prestige + 15));
    expect(sweden.power.military).toBe(military + 50);
    expect(goalsMonth(g.world, scenario).some((r) => r.countryId === 'sweden' && r.goalId === 'sweden-gotland')).toBe(false);
    expect(goalProgress(g.world, scenario, 'sweden').find((p) => p.goal.id === 'sweden-gotland')!.done).toBe(true);
    expect(sweden.treasury).toBeCloseTo(ledgerTreasury(sweden), 6);
    expect(() => worldSchema.parse(g.world)).not.toThrow();
  });

  it('books a treasury reward as income and measures savings from the baseline', () => {
    const g = game(), venice = g.world.countries.venice!;
    venice.treasury += 500000; venice.ledger.eventReceived += 500000;
    const before = venice.treasury;
    goalsMonth(g.world, scenario);
    const done = g.world.goals.venice!.completed.map((c) => c.id);
    expect(done).toContain('venice-treasury');
    expect(done).toContain('common-treasury');
    const reward = [...(scenario.goals.countries.venice ?? []), ...scenario.goals.generic].filter((goal) => done.includes(goal.id)).reduce((n, goal) => n + goal.reward.treasury * 100, 0);
    expect(venice.treasury).toBe(before + reward);
    expect(venice.treasury).toBeCloseTo(ledgerTreasury(venice), 6);
  });

  it('checks goals in the normal monthly simulation', () => {
    const g = game();
    g.world.ownership.gotland = 'sweden';
    g.world.military.controllers.gotland = 'sweden';
    g.advance(32);
    expect(g.world.goals.sweden!.completed.map((c) => c.id)).toContain('sweden-gotland');
  });
});
