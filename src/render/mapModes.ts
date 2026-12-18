import type {World} from '../data/worldSchema';
import {warAgainst,treaty,relation} from '../sim/systems/diplomacy/rules';
import type { Province } from '../data/mapSchema';

export const mapModes = ['political', 'terrain', 'diplomacy', 'economy', 'religion', 'culture', 'trade', 'military'] as const;
export type MapMode = typeof mapModes[number];
export const seaColor = 0x335368;
export const unknownColor = 0xc5b38a;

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
    case 'terrain': return ({ mountains: 0x8c8279, plains: 0xb8bb84, forest: 0x68866a, desert: 0xd7bd7d, sea: seaColor, unknown: unknownColor })[province.terrain];
    case 'economy': {
      if (!province.development) return unknownColor;
      const total = province.development.tax + province.development.production + province.development.manpower;
      return total > 20 ? 0x577a64 : total > 10 ? 0x8d9b71 : 0xc5ba85;
    }
    case 'religion': return province.religion ? identifierColor(province.religion) : unknownColor;
    case 'culture': return province.culture ? identifierColor(province.culture) : unknownColor;
    case 'trade': return province.tradeGood ? identifierColor(province.tradeGood) : unknownColor;
    case 'military': return province.controller ? identifierColor(province.controller) : unknownColor;
    case 'diplomacy': return province.diplomacyColor??unknownColor;
  }
}

export function diplomacyColor(world:World|null,owner:string|null):number {
 const player=world?.playerId;if(!world||!player||!owner)return unknownColor;
 if(owner===player)return 0xc4a05d;if(warAgainst(world,player,owner))return 0xa65d58;
 if(world.diplomacy.subjects[player]===owner||world.diplomacy.subjects[owner]===player)return 0x658daf;
 if(treaty(world,player,owner,'alliance'))return 0x699b77;
 if((world.diplomacy.threat[owner]?.[player]??0)>=40)return 0xbf8750;
 return relation(world,player,owner).opinion>0?0x94aa87:0xb7b299;
}
