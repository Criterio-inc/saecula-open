// Riksmål: kontrolleras vid varje månadsskifte. Uppfyllt mål ger sin belöning en gång; pengarna bokförs som
// händelseintäkt så att skattkammaren alltid stämmer mot huvudboken. Målfilen anger hela mynt; skattkammaren räknar i hundradelar.
const CENTS = 100;
import type { World, Scenario } from '../../data/worldSchema';
import type { Goal } from '../../data/goalSchema';
import { totalDevelopment } from './diplomacy/rules';

export interface GoalProgress { goal: Goal; done: boolean; current: number; target: number; provinces: string[] }

export function goalsFor(scenario: Scenario, countryId: string): Goal[] {
  return [...(scenario.goals.countries[countryId] ?? []), ...scenario.goals.generic];
}

function owned(world: World, countryId: string): string[] {
  return Object.keys(world.ownership).filter((p) => world.ownership[p] === countryId);
}

/** Män i rikets arméer. */
function soldiers(world: World, countryId: string): number {
  return Object.values(world.military.formations).filter((f) => f.owner === countryId && f.kind === 'army').reduce((n, f) => n + f.units.reduce((s, u) => s + u.strength, 0), 0);
}

/** Hur långt riket har kommit mot ett mål, som (nu, mål). */
export function measure(world: World, countryId: string, goal: Goal): { current: number; target: number; provinces: string[] } {
  const c = goal.condition, state = world.goals[countryId];
  switch (c.kind) {
    case 'own': return { current: c.provinces.filter((p) => world.ownership[p] === countryId).length, target: c.provinces.length, provinces: c.provinces };
    case 'develop': {
      const d = world.ownership[c.province] === countryId ? world.provinces[c.province]?.development : null;
      return { current: d ? d.tax + d.production + d.manpower : 0, target: c.total, provinces: [c.province] };
    }
    case 'realmDevelopment': return { current: Math.max(0, totalDevelopment(world, countryId) - (state?.baseline.development ?? 0)), target: c.gain, provinces: [] };
    case 'army': return { current: soldiers(world, countryId), target: Math.max(c.strength, (state?.baseline.army ?? 0) + c.gain), provinces: [] };
    case 'fleet': return { current: Object.values(world.military.formations).filter((f) => f.owner === countryId && f.kind === 'fleet').reduce((n, f) => n + f.units.filter((u) => u.strength > 0).length, 0), target: c.ships, provinces: [] };
    case 'treasuryGain': return { current: Math.max(0, Math.floor(((world.countries[countryId]?.treasury ?? 0) - (state?.baseline.treasury ?? 0)) / CENTS)), target: c.amount, provinces: [] };
    case 'alliance': {
      const allied = world.diplomacy.treaties.some((t) => t.type === 'alliance' && (t.a === countryId || t.b === countryId) && (!c.with.length || c.with.includes(t.a === countryId ? t.b : t.a)));
      return { current: allied ? 1 : 0, target: 1, provinces: [] };
    }
    case 'buildings': return { current: owned(world, countryId).reduce((n, p) => n + (world.provinces[p]?.buildings.length ?? 0), 0), target: c.count, provinces: [] };
    case 'technology': {
      const t = world.interior.countries[countryId]?.technology;
      return { current: t ? t.administration + t.diplomacy + t.military : 0, target: c.total, provinces: [] };
    }
  }
}

export function goalProgress(world: World, scenario: Scenario, countryId: string): GoalProgress[] {
  const done = new Set((world.goals[countryId]?.completed ?? []).map((g) => g.id));
  return goalsFor(scenario, countryId).map((goal) => ({ goal, done: done.has(goal.id), ...measure(world, countryId, goal) }));
}

/** Månadsskiftets kontroll för alla levande riken. Returnerar de mål som just uppfylldes. */
export function goalsMonth(world: World, scenario: Scenario): { countryId: string; goalId: string }[] {
  const alive = new Set(Object.values(world.ownership));
  const reached: { countryId: string; goalId: string }[] = [];
  for (const countryId of Object.keys(world.countries)) {
    const state = world.goals[countryId], country = world.countries[countryId]!;
    if (!state || !alive.has(countryId)) continue;
    const done = new Set(state.completed.map((g) => g.id));
    for (const goal of goalsFor(scenario, countryId)) {
      if (done.has(goal.id)) continue;
      const { current, target } = measure(world, countryId, goal);
      if (current < target) continue;
      const r = goal.reward;
      country.prestige = Math.min(100, country.prestige + r.prestige);
      if (r.treasury) { country.treasury += r.treasury * CENTS; country.ledger.eventReceived += r.treasury * CENTS; }
      country.power.administration += r.administration; country.power.diplomacy += r.diplomacy; country.power.military += r.military;
      state.completed.push({ id: goal.id, date: world.date });
      reached.push({ countryId, goalId: goal.id });
    }
  }
  if (reached.length) world.economyRevision++;
  return reached;
}

/** Utgångsläget som "öka"-målen mäts från, satt när kampanjen skapas. */
export function goalBaselines(world: World): void {
  for (const countryId of Object.keys(world.countries)) {
    world.goals[countryId] = { baseline: { development: totalDevelopment(world, countryId), treasury: world.countries[countryId]!.treasury, army: soldiers(world, countryId) }, completed: [] };
  }
}
