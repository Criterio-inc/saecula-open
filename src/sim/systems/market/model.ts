import {marketGoods,zeroGoods,type MarketGood} from '../../../data/marketSchema';
import type {World,Balance,ProvinceState} from '../../../data/worldSchema';
import type {AtlasMap} from '../../../data/mapSchema';
import {workforceFactor} from '../population/people';
export const goodIndex=(good:string)=>marketGoods.indexOf(good as MarketGood);
export function needsFor(p:ProvinceState,b:Balance){return marketGoods.map(g=>Math.round((p.population??0)/10000*b.market.needPerTenThousand*b.market.needs[g]*1000));}
export function basePrices(b:Balance){return marketGoods.map(id=>b.goods.find(g=>g.id===id)!.price);}
export function localPrices(world:World,b:Balance,id:string){const w=world.market?.warehouses[id];return w?world.market!.prices[w.region]??basePrices(b):basePrices(b);}
export function marketProduction(world:World,b:Balance,id:string){
 const p=world.provinces[id],owner=world.ownership[id],c=owner?world.countries[owner]:null,out=zeroGoods();if(!p?.development||!p.households||!c)return out;
 const units=p.development.production*b.productionPerLevel*(1-p.autonomy/100)*Math.max(.1,1-p.unrest/100)*(world.military.controllers[id]===owner?1:.25)*(world.military.blockades[id]?.length?.5:1)*(c.bankruptMonths?.5:1)*Math.max(.1,1+c.modifiers.production)*(1+p.infrastructure.production)*workforceFactor(p,b)*1000;
 out[0]=units*b.market.basicShare*b.market.basicYield*.85;out[6]=units*b.market.basicShare*b.market.basicYield*.1;out[8]=units*b.market.basicShare*b.market.basicYield*.05;
 const g=p.tradeGood?goodIndex(p.tradeGood):-1;if(g>=0)out[g]!+=units*(1-b.market.basicShare);return out;
}
export function householdPurchase(world:World,b:Balance,id:string,available:number[],prices=localPrices(world,b,id)){
 const p=world.provinces[id]!,needs=needsFor(p,b),consumption=zeroGoods(),owner=world.ownership[id],c=owner?world.countries[owner]:null;
 const base=basePrices(b),tax=c?b.population.taxFactor[c.taxRate]:1,budget=Math.round(needs.reduce((sum,n,i)=>sum+n*base[i]!/1000,0)*b.market.householdBudget*tax*(p.households?.aidMonths?1+b.market.aidBudget:1));let remaining=budget;
 function buy(i:number,wanted:number){const qty=Math.max(0,Math.min(wanted,available[i]!-consumption[i]!,Math.floor(remaining*1000/prices[i]!)));const cost=Math.ceil(qty*prices[i]!/1000);consumption[i]!+=qty;remaining-=cost;return qty;}
 const food=needs[0]!+needs[1]!;let foodLeft=food;for(const i of [0,1].sort((a,c)=>prices[a]!-prices[c]!||a-c))foodLeft-=buy(i,foodLeft);
 let clothLeft=needs[6]!;for(const i of [6,5].sort((a,c)=>prices[a]!-prices[c]!||a-c))clothLeft-=buy(i,clothLeft);
 const salt=buy(8,needs[8]!);
 for(let i=0;i<13;i++)if(![0,1,6,8].includes(i))buy(i,Math.max(0,needs[i]!-consumption[i]!));
 const supply=Math.round(((food?1-foodLeft/food:1)*.85+(needs[6]?1-clothLeft/needs[6]:1)*.1+(needs[8]?salt/needs[8]:1)*.05)*10000)/100;
 return {needs,consumption,budget,spent:budget-remaining,supply};
}
export function warehouseProjection(world:World,b:Balance,id:string){const w=world.market?.warehouses[id];if(!w)return null;const production=marketProduction(world,b,id).map((n,i)=>Math.floor(n+w.productionRemainder[i]!)),available=w.stock.map((n,i)=>n+production[i]!);return {production,...householdPurchase(world,b,id,available)};}
export function marketIncome(world:World,b:Balance,countryId:string){
 let production=0;for(const id in world.market?.warehouses)if(world.ownership[id]===countryId)production+=warehouseProjection(world,b,id)?.spent??0;
 let exports=0,imports=0,fees=0;for(const c of world.market?.contracts??[])if(c.status==='active'){const qty=Math.min(c.quantity,b.market.maximumShipment),value=Math.ceil(qty*c.price/1000);if(c.seller===countryId)exports+=value;if(c.buyer===countryId){imports+=value;fees+=c.freight;}}
 return {production,exports,imports,fees};
}
export function initializeMarkets(world:World,b:Balance,map:AtlasMap){
 world.market={revision:0,nextId:1,warehouses:{},prices:{},history:[],offers:[],contracts:[],shipments:[],ledger:{opening:zeroGoods(),produced:zeroGoods(),consumed:zeroGoods(),spoiled:zeroGoods(),lost:zeroGoods(),endowment:0,householdSpent:0,householdExpired:0,importsPaid:0,refunded:0,sellerReceived:0,fees:0},journal:[],totals:{proposed:0,accepted:0,rejected:0,expired:0,cancelled:0,dispatched:0,delivered:0,returned:0,lost:0}};
 const m=world.market;for(const p of map.provinces){const state=world.provinces[p.id];if(!state?.households)continue;const col=Math.min(3,Math.max(0,Math.floor((p.location[0]+25)/90*4))),row=Math.min(2,Math.max(0,Math.floor((72-p.location[1])/57*3))),region=`${row}:${col}`,stock=needsFor(state,b).map(n=>Math.round(n*b.market.initialMonths));m.warehouses[p.id]={region,stock,productionRemainder:zeroGoods(),last:null};m.prices[region]??=basePrices(b);stock.forEach((n,i)=>m.ledger.opening[i]!+=n);}
 m.history.push({date:world.date,prices:basePrices(b)});
}
