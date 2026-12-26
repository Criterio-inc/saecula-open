import type { World } from '../data/worldSchema';
/** Rikets egen räkning: första armén är nummer 1, även när världen har hundratals andra. */
export function forceNumber(world: World, id: string): number {
  const force = world.military.formations[id]; if (!force) return 0;
  return Object.values(world.military.formations).filter((f) => f.owner === force.owner && f.kind === force.kind && Number(f.id.slice(1)) <= Number(id.slice(1))).length;
}
