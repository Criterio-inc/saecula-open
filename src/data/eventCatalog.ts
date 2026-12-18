import type {Scenario,World} from './worldSchema';
import {afterDays} from '../sim/systems/diplomacy/rules';
const unique=(ids:string[])=>new Set(ids).size===ids.length;
export function validEventCatalog(scenario:Scenario){
 const c=scenario.events,flags=new Set(c.flags),sources=new Set(c.sources.map((s)=>s.id)),religions=new Set(scenario.identity.religions.map((r)=>r.id)),goods=new Set(scenario.balance.goods.map((g)=>g.id));
 if(!unique(c.events.map((e)=>e.id))||!unique(c.flags)||!unique(c.sources.map((s)=>s.id)))return false;
 for(const e of c.events){
  if(e.conditions.yearMin>e.conditions.yearMax||e.kind==='historical'&&!e.source.length||e.source.some((s)=>!sources.has(s))||!unique(e.options.map((o)=>o.id))||[...e.conditions.flags,...e.conditions.absentFlags].some((f)=>!flags.has(f))||e.conditions.faith&&!religions.has(e.conditions.faith)||e.conditions.good&&!goods.has(e.conditions.good))return false;
  if(!e.options.some((o)=>!o.cost.coins&&Object.values(o.cost.power).every((n)=>n===0)&&!o.effects.some((v)=>v.kind==='faith')))return false;
  for(const o of e.options)for(const v of o.effects)if(v.kind==='flag'&&!flags.has(v.flag)||v.kind==='faith'&&!religions.has(v.religion))return false;
 }
 return true;
}
export function validPhase7(world:World,scenario:Scenario,baseline?:Pick<World['trade'],'baselineOutput'|'baselinePopulation'>){
 const exact=(a:object,b:object)=>Object.keys(a).sort().join('|')===Object.keys(b).sort().join('|'),state=world.events,catalog=scenario.events,definitions=new Map(catalog.events.map((e)=>[e.id,e])),validDate=(d:string)=>d>=world.startDate&&d<=world.date;
 if(!exact(state.countries,world.countries)||state.history.length>catalog.balance.historyLimit||!unique(state.pending.map((p)=>p.countryId))||!unique(state.pending.map((p)=>String(p.id))))return false;
 if(state.totals.drawn!==state.totals.chosen+state.totals.lapsed+state.pending.length||state.totals.aiChoices>state.totals.chosen)return false;
 for(const c of Object.values(state.countries))if(c.lastEvent&&!validDate(c.lastEvent)||Object.entries(c.seen).some(([id,d])=>!definitions.has(id)||!validDate(d))||Object.entries(c.flags).some(([id,d])=>!catalog.flags.includes(id)||!validDate(d)))return false;
 for(const e of state.pending)if(!world.countries[e.countryId]||!definitions.has(e.eventId)||e.id>=state.nextId||!validDate(e.created)||e.provinceId&&(!world.provinces[e.provinceId]||world.ownership[e.provinceId]!==e.countryId)||state.countries[e.countryId]?.seen[e.eventId]!==e.created)return false;
 if(!unique(state.active.map((e)=>String(e.id))))return false;
 for(const a of state.active){const e=definitions.get(a.eventId)?.options.find((o)=>o.id===a.optionId)?.effects[a.effectIndex];if(!world.countries[a.countryId]||e?.kind!=='modifier'||a.id>=state.nextId||a.instanceId>=state.nextId||!validDate(a.started)||a.expires<=world.date||a.expires!==afterDays(a.started,e.days))return false;}
 for(const h of state.history){const e=definitions.get(h.eventId);if(!world.countries[h.countryId]||!e||h.instanceId>=state.nextId||!validDate(h.created)||!validDate(h.date)||h.date<h.created||h.provinceId&&!world.provinces[h.provinceId]||!h.optionId||!e.options.some((o)=>o.id===h.optionId)||!unique(h.alternatives.map((a)=>a.optionId))||h.alternatives.length!==e.options.length||h.alternatives.some((a)=>!e.options.some((o)=>o.id===a.optionId)))return false;}
 const trade=world.trade,goods=Object.fromEntries(scenario.balance.goods.map((g)=>[g.id,g]));
 if(!exact(goods,trade.prices)||!exact(goods,trade.output)||!exact(goods,trade.baselineOutput)||trade.history.length>scenario.balance.trade.historyMonths||!trade.history.length)return false;
 if(baseline&&(JSON.stringify(trade.baselineOutput)!==JSON.stringify(baseline.baselineOutput)||trade.baselinePopulation!==baseline.baselinePopulation))return false;
 const pricesValid=(prices:Record<string,number>)=>exact(goods,prices)&&Object.entries(prices).every(([id,price])=>price>=Math.ceil(goods[id]!.price*scenario.balance.trade.minimumPriceFactor)&&price<=Math.floor(goods[id]!.price*scenario.balance.trade.maximumPriceFactor));
 if(!pricesValid(trade.prices)||trade.history.some((h,i)=>!validDate(h.date)||!pricesValid(h.prices)||i>0&&h.date<=trade.history[i-1]!.date))return false;
 return JSON.stringify(trade.history.at(-1)!.prices)===JSON.stringify(trade.prices);
}
