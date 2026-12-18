import {workforceFactor} from './population/people';
import type {World,Balance,ProvinceState,CountryState} from '../../data/worldSchema';

export function tradeOutput(world:World,balance:Balance){
 const output=Object.fromEntries(balance.goods.map((g)=>[g.id,0]));
 for(const p of Object.values(world.provinces)){const owner=world.ownership[p.id],c=owner?world.countries[owner]:null;if(!c||!p.development||!p.tradeGood)continue;
  const quantity=p.development.production*balance.productionPerLevel*(1-p.autonomy/100)*Math.max(.1,1-p.unrest/100)*(world.military.controllers[p.id]===owner?1:.25)*(world.military.blockades[p.id]?.length?.5:1)*(c.bankruptMonths?.5:1)*Math.max(.1,1+c.modifiers.production)*(1+p.infrastructure.production)*workforceFactor(p,balance);
  output[p.tradeGood]=(output[p.tradeGood]??0)+quantity;
 }
 return output;
}
export function initializeTrade(world:World,balance:Balance){
 const output=tradeOutput(world,balance);world.trade.baselineOutput={...output};world.trade.output=output;
 world.trade.baselinePopulation=Math.max(1,Object.values(world.provinces).reduce((n,p)=>n+(p.population??0),0));
 world.trade.prices=Object.fromEntries(balance.goods.map((g)=>[g.id,g.price]));world.trade.history=[{date:world.date,prices:{...world.trade.prices}}];
}
export function tradeMonth(world:World,balance:Balance){
 if(world.military.exercise)return;
 const state=world.trade,b=balance.trade;state.output=tradeOutput(world,balance);
 state.demandIndex=Object.values(world.provinces).reduce((n,p)=>n+(p.population??0),0)/state.baselinePopulation;
 for(const good of balance.goods){const base=state.baselineOutput[good.id]??0,supply=base>0?(state.output[good.id]??0)/base:1;
  const target=good.price*Math.min(b.maximumPriceFactor,Math.max(b.minimumPriceFactor,Math.pow(state.demandIndex/Math.max(.05,supply),b.elasticity)));
  state.prices[good.id]=Math.min(Math.floor(good.price*b.maximumPriceFactor),Math.max(Math.ceil(good.price*b.minimumPriceFactor),Math.round(state.prices[good.id]!+(target-state.prices[good.id]!)*b.adjustment)));
 }
 state.history.push({date:world.date,prices:{...state.prices}});state.history=state.history.slice(-b.historyMonths);state.revision++;world.economyRevision++;
}
export function tradeRate(world:World,country:CountryState,balance:Balance){
 const atWar=Object.values(world.diplomacy.wars).some((w)=>!w.ended&&(w.attackers.includes(country.id)||w.defenders.includes(country.id)));
 return balance.trade.incomeShare*(country.government==='merchant-republic'?1+balance.trade.merchantBonus:1)*(atWar?balance.trade.warFactor:1)*Math.max(.1,1+country.modifiers.trade);
}
export function provinceTrade(world:World,p:ProvinceState,country:CountryState,balance:Balance,production:number){return p.tradeGood?Math.round(production*tradeRate(world,country,balance)):0;}
