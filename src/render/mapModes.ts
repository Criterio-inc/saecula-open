import type {World} from '../data/worldSchema';
import {warAgainst,treaty,relation} from '../sim/systems/diplomacy/rules';
import type { Province } from '../data/mapSchema';

export const mapModes = ['political', 'terrain', 'diplomacy', 'economy', 'religion', 'culture', 'trade', 'military'] as const;
export type MapMode = typeof mapModes[number];
export const seaColor = 0x335368;
export const unknownColor = 0xc5b38a;

/** Välstånd i provinsen: summan av skatt, produktion och arbetskraft. Gränserna följer fördelningen 1444. */
export const WEALTH = [[0, 0xe6d9ae], [6, 0xd3cf8b], [9, 0xb0bd6c], [12, 0x84a65a], [16, 0x55894f], [22, 0x2f6a4b]] as const;
export const GOODS: Record<string, number> = { grain: 0xe0b64a, fish: 0x5f9dbb, timber: 0x5e8a4a, iron: 0x6f7782, copper: 0xc0703c, wool: 0xd9cdb8, cloth: 0xa8527a, wine: 0x7e2f49, salt: 0xb9d3d6, horses: 0x8d6a45, 'naval-supplies': 0x3c6f73, spices: 0xd9782f, 'precious-metals': 0xe8d054 };
export const FAITHS: Record<string, number> = { catholic: 0xd9b44a, orthodox: 0x8a5aa0, protestant: 0x4f7fb5, sunni: 0x4f9660, shia: 0x2f7d86, jewish: 0xa9653b };
export const STANCE = { self: 0xe0a92e, war: 0xb8342a, bond: 0x3f74b8, ally: 0x3f9560, threat: 0xd07a2c, warm: 0xa5bf70, cool: 0xd8ccae, cold: 0xb58a78 };
/** Färgerna i det valda kartläget, med språknyckeln för varje färg. */
export function mapLegend(mode: MapMode): { color: number; key: string }[] {
  if (mode === 'terrain') return [['plains', 0xcfc98a], ['forest', 0x68866a], ['mountains', 0x9a8574], ['desert', 0xe0c07a]].map(([key, color]) => ({ key: key as string, color: color as number }));
  if (mode === 'economy') return [{ key: 'legendPoor', color: WEALTH[0][1] }, { key: 'legendMiddling', color: WEALTH[3][1] }, { key: 'legendRich', color: WEALTH[5][1] }];
  if (mode === 'diplomacy') return (['self', 'ally', 'bond', 'warm', 'cool', 'cold', 'threat', 'war'] as const).map((key) => ({ key: `legend_${key}`, color: STANCE[key] }));
  if (mode === 'trade') return Object.entries(GOODS).map(([key, color]) => ({ key: `good:${key}`, color }));
  if (mode === 'religion') return Object.entries(FAITHS).map(([key, color]) => ({ key, color }));
  return [];
}

export function identifierColor(identifier: string): number {
  let hash = 0;
  for (const char of identifier) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  const palette = [0x8d5360, 0x5d8e93, 0x84925f, 0xc18b50, 0x987da0, 0x628290, 0xb47768, 0xa0a47b];
  return palette[(hash >>> 0) % palette.length]!;
}

export function provinceColor(province: Province & {diplomacyColor?:number}, mode: MapMode, owner: string | null): number {
  if (province.kind === 'sea') return seaColor;
  switch (mode) {
    case 'political': return owner ? identifierColor(owner) : unknownColor;
    case 'terrain': return ({ mountains: 0x9a8574, plains: 0xcfc98a, forest: 0x68866a, desert: 0xe0c07a, sea: seaColor, unknown: unknownColor })[province.terrain];
    case 'economy': {
      if (!province.development) return unknownColor;
      const total = province.development.tax + province.development.production + province.development.manpower;
      return [...WEALTH].reverse().find(([from]) => total >= from)![1];
    }
    case 'religion': return province.religion ? FAITHS[province.religion] ?? identifierColor(province.religion) : unknownColor;
    case 'culture': return province.culture ? identifierColor(province.culture) : unknownColor;
    case 'trade': return province.tradeGood ? GOODS[province.tradeGood] ?? identifierColor(province.tradeGood) : unknownColor;
    case 'military': return province.controller ? identifierColor(province.controller) : unknownColor;
    case 'diplomacy': return province.diplomacyColor??unknownColor;
  }
}

export function diplomacyColor(world:World|null,owner:string|null):number {
 const player=world?.playerId;if(!world||!player||!owner)return unknownColor;
 if(owner===player)return STANCE.self;if(warAgainst(world,player,owner))return STANCE.war;
 if(world.diplomacy.subjects[player]===owner||world.diplomacy.subjects[owner]===player)return STANCE.bond;
 if(treaty(world,player,owner,'alliance'))return STANCE.ally;
 if((world.diplomacy.threat[owner]?.[player]??0)>=40)return STANCE.threat;
 const opinion=relation(world,player,owner).opinion;return opinion>=15?STANCE.warm:opinion<=-15?STANCE.cold:STANCE.cool;
}
