import {marketGoods,zeroGoods,type MarketTerms} from '../../../data/marketSchema';
import type {World,Scenario} from '../../../data/worldSchema';
import type {MilitaryTopology} from '../military/topology';
import {basePrices,goodIndex,householdPurchase,marketProduction,needsFor} from './model';
import {marketAccess,marketNetwork,marketEdgeDays} from './routes';
import {dispatch,marketJournal,marketQuote,pruneContracts,freightUnit} from './orders';
export function marketDay(world:World,scenario:Scenario,topology:MilitaryTopology){
 const m=world.market;if(!m||world.military.exercise)return;const b=scenario.balance;
 m.offers=m.offers.filter(o=>{if(o.expires>world.date&&world.ownership[o.from]===o.seller&&world.ownership[o.to]===o.buyer)return true;m.totals.expired++;marketJournal(world,'offerExpired',o.from,o.to,o.good);return false;});
 for(const c of m.contracts)if(c.status==='active'&&(c.expires<=world.date||world.ownership[c.from]!==c.seller||world.ownership[c.to]!==c.buyer)){c.status=c.expires<=world.date?'expired':'cancelled';c.lastResult=c.status;m.totals[c.status==='expired'?'expired':'cancelled']++;marketJournal(world,c.status,c.from,c.to,c.good);}
 const remove=new Set<number>(),network=marketNetwork(world),access=new Map<string,ReturnType<typeof marketAccess>>();
 const allowed=(seller:string,buyer:string,a:string,b:string)=>{const key=`${seller}:${buyer}`;let query=access.get(key);if(!query){query=marketAccess(world,topology,seller,buyer,network);access.set(key,query);}return query.edge(a,b);};
 function refund(s:NonNullable<World['market']>['shipments'][number]){if(!s.held)return;world.countries[s.buyer]!.treasury+=s.held;world.countries[s.buyer]!.ledger.marketRefunded+=s.held;m!.ledger.refunded+=s.held;s.held=0;}
 function lose(s:NonNullable<World['market']>['shipments'][number],reason:string){refund(s);m!.ledger.lost[goodIndex(s.good)]!+=s.quantity;m!.totals.lost+=s.quantity;marketJournal(world,'lost',s.from,s.to,s.good,s.quantity,0,reason);remove.add(s.id);}
 function turnBack(s:NonNullable<World['market']>['shipments'][number],reason:string){
  refund(s);if(world.ownership[s.from]!==s.seller||!m!.warehouses[s.from]){lose(s,'originLost');return;}
  if(s.edge===0){m!.warehouses[s.from]!.stock[goodIndex(s.good)]!+=s.quantity;m!.totals.returned++;marketJournal(world,'returned',s.from,s.to,s.good,s.quantity,0,reason);remove.add(s.id);return;}
  s.route=s.route.slice(0,s.edge+1).reverse();s.edge=0;s.returning=true;s.blocked=0;s.remaining=marketEdgeDays(topology,b,s.route[0]!,s.route[1]!);marketJournal(world,'returning',s.from,s.to,s.good,s.quantity,0,reason);
 }
 for(const s of m.shipments){
  if(!s.returning&&(world.ownership[s.from]!==s.seller||world.ownership[s.to]!==s.buyer)){turnBack(s,'ownership');continue;}
  const a=s.route[s.edge]!,next=s.route[s.edge+1]!,buyer=s.returning?s.seller:s.buyer;
  if(!allowed(s.seller,buyer,a,next)){s.blocked++;if(s.blocked>=b.market.blockedDays){if(s.returning)lose(s,'returnBlocked');else turnBack(s,'routeBlocked');}continue;}
  s.blocked=0;if(--s.remaining>0)continue;s.edge++;
  if(s.edge<s.route.length-1){s.remaining=marketEdgeDays(topology,b,s.route[s.edge]!,s.route[s.edge+1]!);continue;}
  if(s.returning){if(world.ownership[s.from]===s.seller){m.warehouses[s.from]!.stock[goodIndex(s.good)]!+=s.quantity;m.totals.returned++;marketJournal(world,'returned',s.from,s.to,s.good,s.quantity);}else lose(s,'originLost');remove.add(s.id);continue;}
  const lost=Math.floor(s.quantity*s.lossRate),delivered=s.quantity-lost,index=goodIndex(s.good),paid=Math.floor(s.held*delivered/s.quantity),refundAmount=s.held-paid;
  world.countries[s.seller]!.treasury+=paid;world.countries[s.seller]!.ledger.marketReceived+=paid;m.ledger.sellerReceived+=paid;world.countries[s.buyer]!.treasury+=refundAmount;world.countries[s.buyer]!.ledger.marketRefunded+=refundAmount;m.ledger.refunded+=refundAmount;s.held=0;m.ledger.lost[index]!+=lost;m.totals.lost+=lost;m.warehouses[s.to]!.stock[index]!+=delivered;m.totals.delivered++;
  const c=m.contracts.find(c=>c.id===s.contractId);if(c)c.received+=delivered;marketJournal(world,'delivered',s.from,s.to,s.good,delivered,paid,lost?String(lost):'');remove.add(s.id);
 }
 if(remove.size)m.shipments=m.shipments.filter(s=>!remove.has(s.id));pruneContracts(m);
 if(m.shipments.length||remove.size)m.revision++;
}
/** Stable largest-remainder allocation. Input object/list order has no priority. */
export function allocate(capacity:number,requests:{id:number;quantity:number}[]){
 const sorted=[...requests].sort((a,b)=>a.id-b.id),total=sorted.reduce((n,r)=>n+r.quantity,0),result=new Map<number,number>();if(total<=capacity){for(const r of sorted)result.set(r.id,r.quantity);return result;}
 let used=0;const remainders=sorted.map(r=>{const exact=r.quantity*capacity/Math.max(1,total),qty=Math.floor(exact);result.set(r.id,qty);used+=qty;return {id:r.id,remainder:exact-qty};}).sort((a,b)=>b.remainder-a.remainder||a.id-b.id);
 for(let i=0;i<capacity-used;i++)result.set(remainders[i]!.id,result.get(remainders[i]!.id)!+1);return result;
}
export function marketMonth(world:World,scenario:Scenario,topology?:MilitaryTopology){
 const m=world.market;if(!m||world.military.exercise)return;const b=scenario.balance;
 // Compute every province's work from the same pre-consumption population.
 const work=new Map(Object.keys(m.warehouses).sort().map(id=>[id,marketProduction(world,b,id)]));
 for(const id of Object.keys(m.warehouses).sort()){
  const w=m.warehouses[id]!,owner=world.ownership[id],c=owner?world.countries[owner]:null;if(!c)continue;
  const raw=work.get(id)!,production=raw.map((n,i)=>{const value=n+w.productionRemainder[i]!,qty=Math.floor(value);w.productionRemainder[i]=value-qty;return qty;});
  for(let i=0;i<13;i++){const spoiled=Math.floor(w.stock[i]!*b.market.spoilage);w.stock[i]!-=spoiled;m.ledger.spoiled[i]!+=spoiled;w.stock[i]!+=production[i]!;m.ledger.produced[i]!+=production[i]!;}
  const q=householdPurchase(world,b,id,w.stock);q.consumption.forEach((n,i)=>{w.stock[i]!-=n;m.ledger.consumed[i]!+=n;});m.ledger.endowment+=q.budget;m.ledger.householdSpent+=q.spent;m.ledger.householdExpired+=q.budget-q.spent;c.treasury+=q.spent;c.ledger.production+=q.spent;w.last={date:world.date,production,...q};
  for(let i=0;i<13;i++){const cap=q.needs[i]!*b.market.storageMonths+production[i]!,discard=Math.max(0,w.stock[i]!-Math.floor(cap));w.stock[i]!-=discard;m.ledger.spoiled[i]!+=discard;}
 }
 if(!topology){updateMarketPrices(world,scenario);m.revision++;world.economyRevision++;return;}
 type Plan={id:number;terms:MarketTerms;quantity:number;seller:string;buyer:string;feeUnit:number};let plans:Plan[]=[];
 for(const c of m.contracts.filter(c=>c.status==='active').sort((a,b)=>a.id-b.id)){
  const q=marketQuote(world,scenario,topology,c.seller,{...c,quantity:1,replaces:c.id});if(q.error&&q.error!=='MARKET_NO_SUPPLY'&&q.error!=='INSUFFICIENT_FUNDS'){c.lastResult=q.error;continue;}if(!q.route){c.lastResult='NO_ROUTE';continue;}
  c.freight=Math.ceil(Math.min(c.quantity,b.market.maximumShipment)/1000*freightUnit(world,scenario,c.buyer,q.route.distance));
  plans.push({id:c.id,terms:c,quantity:Math.min(c.quantity,b.market.maximumShipment),seller:c.seller,buyer:c.buyer,feeUnit:freightUnit(world,scenario,c.buyer,q.route.distance)});
 }
 const sources=new Map<string,Plan[]>();for(const p of plans){const key=`${p.terms.from}:${p.terms.good}`,list=sources.get(key)??[];list.push(p);sources.set(key,list);}
 for(const group of sources.values()){const p=group[0]!,i=goodIndex(p.terms.good),reserve=group.some(p=>p.terms.keepReserve)?needsFor(world.provinces[p.terms.from]!,b)[i]!:0,available=Math.max(0,m.warehouses[p.terms.from]!.stock[i]!-reserve),shares=allocate(available,group.map(p=>({id:p.id,quantity:p.quantity})));for(const p of group)p.quantity=shares.get(p.id)!;}
 const buyers=new Map<string,Plan[]>();for(const p of plans){const list=buyers.get(p.buyer)??[];list.push(p);buyers.set(p.buyer,list);}
 for(const [buyer,group] of buyers){const cost=(p:Plan,q:number)=>Math.ceil(q*p.terms.price/1000)+Math.ceil(q*p.feeUnit/1000),costs=group.map(p=>({id:p.id,quantity:cost(p,p.quantity)})),shares=allocate(world.countries[buyer]!.treasury,costs);for(const p of group){const budget=shares.get(p.id)!;let low=0,high=p.quantity;while(low<high){const mid=Math.ceil((low+high)/2);if(cost(p,mid)<=budget)low=mid;else high=mid-1;}p.quantity=low;}}
 const month=Number(world.date.slice(0,4))*12+Number(world.date.slice(5,7)),shift=month%Math.max(1,plans.length);plans=[...plans.slice(shift),...plans.slice(0,shift)];
 for(const p of plans){const c=m.contracts.find(c=>c.id===p.id)!;if(!p.quantity){c.lastResult='unfilled';continue;}if(m.shipments.length>=b.market.maximumShipments){c.lastResult='TRANSPORT_CAPACITY';continue;}if(dispatch(world,scenario,topology,p.terms,p.quantity,p.id)){c.sent+=p.quantity;c.lastResult=p.quantity<c.quantity?'partial':'dispatched';}else c.lastResult='unfilled';}
 updateMarketPrices(world,scenario);m.revision++;world.economyRevision++;
}
export function updateMarketPrices(world:World,scenario:Scenario){
 const m=world.market!,b=scenario.balance,base=basePrices(b),needs:Record<string,number[]>={},supply:Record<string,number[]>={};
 for(const w of Object.values(m.warehouses)){needs[w.region]??=zeroGoods();supply[w.region]??=zeroGoods();for(let i=0;i<13;i++){needs[w.region]![i]!+=w.last?.needs[i]??0;supply[w.region]![i]!+=w.stock[i]!+(w.last?.production[i]??0);}}
 for(const [region,prices] of Object.entries(m.prices))for(let i=0;i<13;i++){const ratio=(needs[region]?.[i]??0)/Math.max(1,(supply[region]?.[i]??0)/2),target=base[i]!*Math.min(b.trade.maximumPriceFactor,Math.max(b.trade.minimumPriceFactor,Math.pow(ratio,b.trade.elasticity)));prices[i]=Math.max(Math.ceil(base[i]!*b.trade.minimumPriceFactor),Math.min(Math.floor(base[i]!*b.trade.maximumPriceFactor),Math.round(prices[i]!+(target-prices[i]!)*b.trade.adjustment)));}
 const regions=Object.values(m.prices),average=base.map((n,i)=>regions.length?Math.round(regions.reduce((sum,p)=>sum+p[i]!,0)/regions.length):n);m.history.push({date:world.date,prices:average});m.history=m.history.slice(-12);
 world.trade.prices=Object.fromEntries(marketGoods.map((g,i)=>[g,average[i]!]));world.trade.output=Object.fromEntries(marketGoods.map((g,i)=>[g,Object.values(m.warehouses).reduce((n,w)=>n+(w.last?.production[i]??0),0)/1000]));world.trade.history.push({date:world.date,prices:{...world.trade.prices}});world.trade.history=world.trade.history.slice(-b.trade.historyMonths);world.trade.revision++;
}
