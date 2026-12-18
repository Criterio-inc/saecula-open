import type {AiContext,Candidate} from './context';
import {candidate,order,finances} from './context';
import {marketGoods,type MarketTerms} from '../data/marketSchema';
import {needsFor,localPrices,goodIndex} from '../sim/systems/market/model';
import {marketQuote,marketAcceptance} from '../sim/systems/market/orders';
import {daysBetween} from '../sim/systems/diplomacy/rules';
export function marketCandidates(ctx:AiContext,id:string):Candidate[]{
 const {world,scenario,topology}=ctx,m=world.market;if(!m)return [];const own=Object.keys(m.warehouses).filter(p=>world.ownership[p]===id&&world.military.controllers[p]===id).sort();if(!own.length)return [];
 const active=m.contracts.filter(c=>c.status==='active'&&(c.seller===id||c.buyer===id)),pending=m.offers.filter(o=>o.seller===id||o.buyer===id),value=finances(ctx,id),reserve=Math.max(0,value.expenses)*scenario.ai.reserveMonths,result:Candidate[]=[];
 const needsCache=new Map<string,number[]>(),needsAt=(p:string)=>{let value=needsCache.get(p);if(!value){value=needsFor(world.provinces[p]!,scenario.balance);needsCache.set(p,value);}return value;};
 const distance=(a:string,b:string)=>{const x=topology.point(a),y=topology.point(b);return Math.hypot(x[0]-y[0],x[1]-y[1]);};
 for(const c of active){const from=localPrices(world,scenario.balance,c.from)[goodIndex(c.good)]!,to=localPrices(world,scenario.balance,c.to)[goodIndex(c.good)]!,desired=Math.round((from+to)/2);if(daysBetween(c.created,world.date)>180&&Math.abs(desired-c.price)>c.price*.2&&!pending.some(o=>o.replaces===c.id)){
  const terms={from:c.from,to:c.to,good:c.good,quantity:c.quantity,price:desired,months:12,keepReserve:true,replaces:c.id},q=marketQuote(world,scenario,topology,id,terms);if(!q.error&&marketAcceptance(world,scenario,terms,id===c.seller?c.buyer:c.seller,q).score>=0)result.push(candidate('marketRenegotiate','economy',c.to,order('marketPropose',{terms}),[{key:'income',value:40},{key:'cost',value:-q.fee/100}]));
 }if(c.buyer===id&&world.countries[id]!.treasury<reserve&&c.price*c.quantity/1000>value.net)result.push(candidate('marketCancel','reserve',String(c.id),order('marketCancel',{contractId:c.id}),[{key:'reserve',value:75}]));}
 // A bounded search: only the three nearest eligible depots are route-quoted. When the shared shipping lanes are full, no new shipment is proposed.
 for(const to of m.shipments.length<scenario.balance.market.maximumShipments?own.slice(0,3):[]){
  const needs=needsAt(to),stock=m.warehouses[to]!.stock;
  for(const i of [0,6,8])if(stock[i]!<needs[i]!){const sources=own.filter(from=>from!==to&&m.warehouses[from]!.stock[i]!>needsAt(from)[i]!*2).sort((a,b)=>distance(a,to)-distance(b,to)||a.localeCompare(b)).slice(0,3);for(const from of sources){
   const quantity=Math.min(scenario.balance.market.maximumShipment,needs[i]!-stock[i]!,m.warehouses[from]!.stock[i]!-needsAt(from)[i]!*2);if(quantity<=0)continue;const terms:MarketTerms={from,to,good:marketGoods[i]!,quantity,price:1,months:1,keepReserve:true,replaces:null},q=marketQuote(world,scenario,topology,id,terms,true);if(!q.error&&world.countries[id]!.treasury>=q.fee+reserve){result.push(candidate('marketSupply','economy',to,order('marketTransfer',{from,to,good:terms.good,quantity,keepReserve:true}),[{key:'supply',value:75},{key:'cost',value:-q.fee/100}]));break;}
  }}
 }
 if(active.length>=scenario.balance.market.maximumContracts||pending.length>=2)return result;
 const surplus=own.flatMap(from=>{const need=needsAt(from);return marketGoods.map((good,i)=>({from,good,i,extra:m.warehouses[from]!.stock[i]!-need[i]!*2}));}).filter(x=>x.extra>=50).sort((a,b)=>b.extra-a.extra||a.from.localeCompare(b.from)||a.i-b.i).slice(0,2);
 for(const offer of surplus){const buyers=Object.keys(m.warehouses).filter(to=>world.ownership[to]&&world.ownership[to]!==id&&world.military.controllers[to]===world.ownership[to]&&!active.some(c=>c.from===offer.from&&c.to===to&&c.good===offer.good)&&!pending.some(o=>o.from===offer.from&&o.to===to&&o.good===offer.good)&&m.warehouses[to]!.stock[offer.i]!<needsAt(to)[offer.i]!*2).sort((a,b)=>distance(offer.from,a)-distance(offer.from,b)||a.localeCompare(b)).slice(0,3);
  for(const to of buyers){const buyer=world.ownership[to]!,need=needsAt(to)[offer.i]!,quantity=Math.max(1,Math.min(scenario.balance.market.maximumShipment,offer.extra,Math.max(50,need))),price=Math.round((localPrices(world,scenario.balance,offer.from)[offer.i]!+localPrices(world,scenario.balance,to)[offer.i]!)/2),terms:MarketTerms={from:offer.from,to,good:offer.good,quantity,price,months:12,keepReserve:true,replaces:null};
   const q=marketQuote(world,scenario,topology,id,terms);if(q.error||world.countries[buyer]!.treasury<(q.cost+q.fee)*3||marketAcceptance(world,scenario,terms,buyer,q).score<0)continue;
   result.push(candidate('marketExport','economy',to,order('marketPropose',{terms}),[{key:'income',value:35+Math.min(20,q.cost/100)},{key:'reserve',value:Math.min(15,offer.extra/1000)},{key:'distance',value:-q.route!.days/20},{key:'cost',value:-q.fee/100}]));break;
  }
 }
 return result;
}
