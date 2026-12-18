import {warehouseProjection,localPrices,householdPurchase} from '../market/model';
import type {World,Balance,ProvinceState} from '../../../data/worldSchema';
import type {HouseholdRole} from '../../../data/populationSchema';
import {provinceIncome} from '../economy';
import {roleGroup,workforceFactor} from './people';
export function supplyQuote(world:World,balance:Balance,p:ProvinceState){
 const owner=world.ownership[p.id],country=owner?world.countries[owner]:null,b=balance.population;
 if(!country||!p.households||p.population===null)return null;
 if(world.market&&!world.military.exercise){
  const q=warehouseProjection(world,balance,p.id);if(q){const prices=localPrices(world,balance,p.id),need=q.needs.reduce((sum,n,i)=>sum+n*prices[i]!/1000,0);
   const unaided=p.households.aidMonths?{...world,provinces:{...world.provinces,[p.id]:{...p,households:{...p.households,aidMonths:0}}}}:world;
   const w=world.market.warehouses[p.id]!,available=w.stock.map((n,i)=>n+q.production[i]!),base=householdPurchase(unaided,balance,p.id,available).supply;
   return {physical:true,supply:q.supply,base,aid:q.supply-base,need,means:q.budget,basket:need/Math.max(1,(p.population??0)/10000*b.needPerTenThousand),control:world.military.controllers[p.id]===owner?1:.25,blockade:world.military.blockades[p.id]?.length?.5:1,taxFactor:b.taxFactor[country.taxRate],workforce:workforceFactor(p,balance),unrest:(1-q.supply/100)*b.unrestMaximum};
  }
 }
 const basket=b.needBasket.reduce((n,item)=>n+(world.trade.prices[item.good]??balance.goods.find(g=>g.id===item.good)!.price)*item.weight,0),need=p.population/10000*b.needPerTenThousand*basket;
 const control=world.military.controllers[p.id]===owner?1:.25,blockade=world.military.blockades[p.id]?.length?.5:1;
 const means=provinceIncome(p,country,balance,control*blockade,world.trade.prices).production*b.taxFactor[country.taxRate];
 const base=need>0?Math.min(100,means/need*100):100,aid=p.households.aidMonths?b.aidBoost:0,supply=Math.round(Math.min(100,base+aid)*100)/100;
 return {physical:false,supply,base,aid,need,means,basket,control,blockade,taxFactor:b.taxFactor[country.taxRate],workforce:workforceFactor(p,balance),unrest:(1-supply/100)*b.unrestMaximum};
}
export type PopulationAction={kind:'aid'}|{kind:'training';from:HouseholdRole;to:HouseholdRole};
export function populationQuote(world:World,balance:Balance,actor:string|null,provinceId:string,action:PopulationAction){
 const p=world.provinces[provinceId],c=actor?world.countries[actor]:null,b=balance.population,h=p?.households,units=Math.ceil((p?.population??0)/10000),cost=units*(action.kind==='aid'?b.aidCoins:b.trainingCoins),power=action.kind==='aid'?0:b.trainingPower;
 let people=0;const before=p?supplyQuote(world,balance,p):null;let afterFactor=p?workforceFactor(p,balance):1;
 if(action.kind==='training'&&p&&h){const from=roleGroup(p,action.from),to=roleGroup(p,action.to);people=Math.max(0,Math.min(Math.floor((p.population??0)*b.trainingShare),(from?.count??0)-(from?.inService??0),Math.floor((p.population??0)*b.targetMaximum)-(to?.count??0)));if(from&&to){const preview={...p,households:{...h,groups:h.groups.map(g=>({...g}))}};roleGroup(preview,action.from)!.count-=people;roleGroup(preview,action.to)!.count+=people;afterFactor=workforceFactor(preview,balance);}}
 const aided=action.kind==='aid'&&world.market&&p&&h?warehouseProjection({...world,provinces:{...world.provinces,[p.id]:{...p,households:{...h,aidMonths:b.aidMonths}}}},balance,p.id)?.supply:null;
 const error=world.military.exercise?'INVALID_COMMAND':!c?'NO_PLAYER':!p||!h||!p.population?'INVALID_PROVINCE':world.ownership[provinceId]!==actor||world.military.controllers[provinceId]!==actor?'NOT_OWNED':action.kind==='aid'&&(h.aidMonths>0||before!.supply>=100)||action.kind==='training'&&(Boolean(h.project)||action.from===action.to||!people)?'LIMIT_REACHED':c.treasury<cost?'INSUFFICIENT_FUNDS':c.power.administration<power?'INSUFFICIENT_POWER':null;
 return {cost,power,people,months:action.kind==='aid'?b.aidMonths:b.trainingMonths,before:before?.supply??0,after:action.kind==='aid'?(aided??Math.min(100,(before?.base??0)+b.aidBoost)):before?.supply??0,beforeFactor:p?workforceFactor(p,balance):1,afterFactor,error} as const;
}

/** The first household model shares provincial means proportionally by residents;
 * role productivity affects that common pool, without inventing private wealth. */
export function householdQuote(province:ProvinceState,summary:NonNullable<ReturnType<typeof supplyQuote>>,role:HouseholdRole){
 const group=roleGroup(province,role);if(!group||province.population===null)return null;
 const share=province.population>0?group.count/province.population:0;
 return {role,people:group.count,need:summary.need*share,means:summary.means*share,supply:summary.supply};
}
