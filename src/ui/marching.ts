// Marschorder från kartan: vilken väg hären tar, hur lång tid det tar och själva ordern.
// Vägvalet räknas ut av samma regler som simuleringen använder (planMarch); här finns inga egna spelregler.
import type { AtlasMap } from '../data/mapSchema';
import type { Formation, Navigation } from '../data/militarySchema';
import type { World } from '../data/worldSchema';
import type { Point } from '../sim/geometry';
import { militaryBalance } from '../data/scenario';
import { LandTopology } from '../sim/systems/military/topology';
import { planMarch, marchDaysLeft } from '../sim/systems/military/march';
import { engaged, isAccessible, provinceSupply, strength } from '../sim/systems/military/rules';
import { useUIStore } from './store';
import { sendGame } from './gameBridge';

/** Landkartan plus havsnätets knutpunkter, som simuleringen redan har räknat fram. */
class TableTopology extends LandTopology {
  constructor(map: AtlasMap, readonly nodes: Navigation) { super(map); }
  override point(id: string): Point { return this.nodes[id]?.center ?? super.point(id); }
}
const tables = new WeakMap<AtlasMap, TableTopology>();
function table(map: AtlasMap, nodes: Navigation) { let t = tables.get(map); if (!t || t.nodes !== nodes) { t = new TableTopology(map, nodes); tables.set(map, t); } return t; }

export const idle = (world: World, f: Formation) => !f.recruitDays && !f.remainingDays && !f.embarkedOn && !engaged(world, f.id);
/** Alla egna redo styrkor på samma plats. De marscherar som en här. */
export function stackOf(world: World, f: Formation): Formation[] {
  if (!idle(world, f)) return [f];
  return [f, ...Object.values(world.military.formations).filter((g) => g.id !== f.id && g.owner === f.owner && g.kind === f.kind && g.location === f.location && idle(world, g) && !g.cargo.length && !f.cargo.length)];
}
export interface MarchPlan { targetId: string; land: string | null; days: number; points: Point[]; crowded: number | null }
/** Vägen till ett landskap eller en havszon. Flottor går till närmaste vatten utanför landskapet. */
export function marchPlan(world: World, map: AtlasMap, nodes: Navigation, f: Formation, id: string): MarchPlan | 'noAccess' | 'noRoute' {
  const t = table(map, nodes), province = t.provinces.get(id); if (!province) return 'noRoute';
  const points = (route: string[]) => [t.point(f.location), ...route.map((r) => t.point(r))];
  if (f.kind === 'army') {
    if (province.kind !== 'land') return 'noRoute';
    if (!isAccessible(world, f.owner, id)) return 'noAccess';
    const plan = planMarch(world, f, id, militaryBalance, t); if (!plan) return 'noRoute';
    const men = stackOf(world, f).reduce((n, g) => n + strength(g), 0), food = Math.floor(provinceSupply(world.provinces[id], province.terrain === 'sea' ? 'unknown' : province.terrain, militaryBalance));
    return { targetId: id, land: null, days: plan.days, points: points(plan.route), crowded: men > food ? food : null };
  }
  const basin = nodes[f.location]?.basin, here = nodes[f.location];
  if (f.cargo.length && province.kind === 'land' && here?.coasts.includes(id)) return isAccessible(world, f.owner, id) ? { targetId: f.location, land: id, days: 0, points: [t.point(f.location), t.point(id)], crowded: null } : 'noAccess';
  const plans = Object.values(nodes).filter((n) => n.basin === basin && (province.kind === 'sea' ? n.zoneId === id : n.coasts.includes(id)))
    .map((n) => ({ n, plan: planMarch(world, f, n.id, militaryBalance, t, (s) => nodes[s]?.neighbors ?? []) })).filter((p) => p.plan).sort((a, b) => a.plan!.days - b.plan!.days || a.n.id.localeCompare(b.n.id));
  const best = plans[0]; if (!best) return 'noRoute';
  return { targetId: best.n.id, land: null, days: best.plan!.days, points: points(best.plan!.route), crowded: null };
}
export function daysLeft(world: World, map: AtlasMap, nodes: Navigation, f: Formation) { return marchDaysLeft(world, f, militaryBalance, table(map, nodes)); }

/** Ger marschordern. Styrkor i samma trave slås ihop först, så att de går som en här. */
export async function orderMarch(provinceId: string): Promise<boolean> {
  const s = useUIStore.getState(), world = s.world, f = s.selectedFormation ? world?.military.formations[s.selectedFormation] : undefined;
  if (!world || !s.map || !f || f.owner !== world.playerId) return false;
  if (f.location === provinceId && !f.remainingDays) { s.setMarching(false); return false; }
  const plan = marchPlan(world, s.map, s.navigation, f, provinceId);
  if (typeof plan === 'string') { s.setActionError(plan === 'noAccess' ? 'MILITARY_ACCESS' : 'NO_ROUTE'); return false; }
  s.setMarching(false);
  if (plan.land) { for (const armyId of f.cargo) if (!await sendGame({ type: 'disembark', armyId, targetId: plan.land })) return false; return true; }
  for (const other of stackOf(world, f)) if (other.id !== f.id) await sendGame({ type: 'mergeFormations', formationId: f.id, otherId: other.id });
  return Boolean(await sendGame({ type: 'moveFormation', formationId: f.id, targetId: plan.targetId }));
}
/** Kallar alla rikets lediga härar till samma landskap. */
export async function gather(target: Formation) {
  const world = useUIStore.getState().world; if (!world) return;
  for (const f of Object.values(world.military.formations)) if (f.owner === target.owner && f.kind === target.kind && f.location !== target.location && idle(world, f)) await sendGame({ type: 'moveFormation', formationId: f.id, targetId: target.location });
}
