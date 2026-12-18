import {emptyInfrastructure,type BuildingKind} from '../../data/civicSchema';
import type {World,Balance,ProvinceState,CountryState} from '../../data/worldSchema';
import {realmDevelopment} from './interior/rules';

export function realmRank(world:World,id:string,balance:Balance){const development=realmDevelopment(world,id),[regional,great]=balance.civic.rankThresholds;return {development,rank:development>=great?3:development>=regional?2:1} as const;}
export function republicanPressure(country:CountryState){return country.republicanTradition===null?0:Math.max(0,(50-country.republicanTradition)/50);}
export function stabilityCost(country:CountryState,balance:Balance){return Math.ceil(balance.stabilityPowerCost*(1+republicanPressure(country)*balance.civic.traditionStabilityPenalty));}
export function infrastructureFor(province:ProvinceState,balance:Balance){
 const result=emptyInfrastructure();for(const kind of province.buildings){const b=balance.civic.buildings.find(b=>b.id===kind)!;for(const key of Object.keys(result) as (keyof typeof result)[])result[key]+=b.effects[key];}return result;
}
export function buildingQuote(world:World,actor:string|null,provinceId:string,kind:BuildingKind,balance:Balance){
 const country=actor?world.countries[actor]:null,province=world.provinces[provinceId],definition=balance.civic.buildings.find(b=>b.id===kind)!;
 const cost=Math.ceil(definition.cost*(1+(country?.inflation??0)/100));
 const error=!country?'NO_PLAYER':!province?.development?'INVALID_PROVINCE':world.ownership[provinceId]!==actor||world.military.controllers[provinceId]!==actor?'NOT_OWNED':province.construction||province.buildings.includes(kind)?'LIMIT_REACHED':(world.interior.countries[actor!]?.technology[definition.track]??0)<definition.level?'TECHNOLOGY_REQUIRED':country.treasury<cost?'INSUFFICIENT_FUNDS':null;
 return {definition,cost,error} as const;
}
export function buildProvince(world:World,provinceId:string,kind:BuildingKind,balance:Balance){
 const quote=buildingQuote(world,world.playerId,provinceId,kind,balance);if(quote.error)return quote.error;
 const c=world.countries[world.playerId!]!,p=world.provinces[provinceId]!;c.treasury-=quote.cost;c.ledger.buildings+=quote.cost;p.construction={kind,remainingDays:quote.definition.days,started:world.date,paidBy:c.id};world.economyRevision++;return null;
}
export function civicDay(world:World,balance:Balance){
 for(const p of Object.values(world.provinces))if(p.construction){
  if(world.ownership[p.id]!==p.construction.paidBy){p.construction=null;world.economyRevision++;continue;}
  if(world.military.controllers[p.id]!==p.construction.paidBy)continue;
  p.construction.remainingDays--;if(!p.construction.remainingDays){p.buildings.push(p.construction.kind);p.construction=null;p.infrastructure=infrastructureFor(p,balance);world.economyRevision++;}
 }
 if(world.date.endsWith('-01'))for(const c of Object.values(world.countries))if(c.republicanTradition!==null){const gain=balance.civic.traditionRecovery-(world.diplomacy.exhaustion[c.id]??0)*balance.civic.traditionExhaustion;c.republicanTradition=Math.max(0,Math.min(100,Math.round((c.republicanTradition+gain)*100)/100));}
}
export function reconcileCivicOwnership(world:World){for(const p of Object.values(world.provinces))if(p.construction&&world.ownership[p.id]!==p.construction.paidBy){p.construction=null;world.economyRevision++;}}
export function validCivic(world:World,balance:Balance){
 for(const c of Object.values(world.countries))if(c.government?.includes('republic')?c.republicanTradition===null:c.republicanTradition!==null)return false;
 for(const p of Object.values(world.provinces)){
  if(new Set(p.buildings).size!==p.buildings.length||JSON.stringify(p.infrastructure)!==JSON.stringify(infrastructureFor(p,balance)))return false;
  const q=p.construction;if(q&&(!world.countries[q.paidBy]||q.started<world.startDate||q.started>world.date||world.ownership[p.id]!==q.paidBy||p.buildings.includes(q.kind)||q.remainingDays>balance.civic.buildings.find(b=>b.id===q.kind)!.days))return false;
 }
 return true;
}
