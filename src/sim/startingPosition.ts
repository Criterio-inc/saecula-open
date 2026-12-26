// Utgångsläget 1444: vilka landskap som var rika, vad de var kända för och vilka härar som stod under vapen.
import rawWealth from '../../data/wealth.json';
import {z} from 'zod';
import {newFormation} from './systems/military/commands';
import {provinceSupply} from './systems/military/rules';
import type {AtlasMap} from '../data/mapSchema';
import type {Scenario,World} from '../data/worldSchema';
const levels=z.record(z.string(),z.array(z.string()));
export const wealthSchema=z.strictObject({source:z.string(),confidence:z.literal('låg'),note:z.string(),extra:levels,poorer:levels,goods:z.record(z.string(),z.string())});
export const wealth=wealthSchema.parse(rawWealth);
const change=new Map<string,number>([...Object.entries(wealth.extra).flatMap(([n,ids])=>ids.map((id):[string,number]=>[id,Number(n)])),...Object.entries(wealth.poorer).flatMap(([n,ids])=>ids.map((id):[string,number]=>[id,-Number(n)]))]);
interface Development {tax:number;production:number;manpower:number}
/** Terrängens grundvärde plus eller minus det som skilde trakten från andra. Rikedom ger mest handel och skatt, fattigdom tar av allt. */
export function startingDevelopment(id:string,base:Development):Development{
  const result={...base},n=change.get(id)??0,order=['production','tax','production','tax','manpower','tax'] as const;
  for(let i=0;i<Math.abs(n);i++){if(n>0)result[order[i%order.length]!]++;else{const top=(['production','tax','manpower'] as const).reduce((a,b)=>result[b]>result[a]?b:a);result[top]=Math.max(1,result[top]-1);}}
  return result;
}
export function startingGood(id:string){return wealth.goods[id]??null;}
/** Ett stående följe i varje rike från dag ett: ett regemente per fyra landskap, högst åtta. Huvudhären står vid huvudorten,
 *  resten i de folkrikaste landskapen längre bort. Ingen här är större än vad marken kan föda. */
export function startingArmies(world:World,map:AtlasMap,scenario:Scenario){
  if(!scenario.military.startingArmyProvinces)return;
  const unit=scenario.military.units.find((u)=>u.id==='infantry')!,seats=new Map(map.capitals.map((c)=>[c.countryId,c.provinceId])),land=new Map(map.provinces.map((p)=>[p.id,p]));
  const apart=(a:string,b:string)=>{const p=land.get(a)!.center,q=land.get(b)!.center;return Math.hypot(p[0]-q[0],p[1]-q[1]);};
  const room=(id:string)=>{const terrain=land.get(id)!.terrain;return Math.max(1,Math.floor(provinceSupply(world.provinces[id],terrain==='sea'?'unknown':terrain,scenario.military)*scenario.ai.supplyFraction/unit.size));};
  for(const country of Object.values(world.countries)){
    const own=Object.keys(world.ownership).filter((p)=>world.ownership[p]===country.id).sort((a,b)=>(world.provinces[b]!.population??0)-(world.provinces[a]!.population??0)||a.localeCompare(b));if(!own.length)continue;
    const seat=seats.get(country.id),first=seat&&own.includes(seat)?seat:own[0]!,places=[first];
    for(const p of own)if(places.every((q)=>apart(p,q)>=280))places.push(p);
    for(const p of own)if(!places.includes(p))places.push(p);
    let left=Math.max(1,Math.min(8,Math.round(own.length/scenario.military.startingArmyProvinces)));
    for(const place of places){
      const size=Math.min(left,room(place));let main:ReturnType<typeof newFormation>|null=null;
      for(let i=0;i<size;i++){if(country.manpower<unit.manpower){left=0;break;}country.treasury+=unit.cost;country.ledger.opening+=unit.cost;const made=newFormation(world,scenario,country.id,place,'infantry',true);if(main){main.units.push(...made.units);delete world.military.formations[made.id];}else main=made;left--;}
      if(left<=0)break;
    }
  }
}
