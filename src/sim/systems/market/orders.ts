import type {World,Scenario} from '../../../data/worldSchema';
import type {MilitaryTopology} from '../military/topology';
import type {MarketTerms,MarketState} from '../../../data/marketSchema';
import type {SimCommand,SimResponse} from '../../protocol';
import {afterDays} from '../diplomacy/rules';
import {goodIndex,localPrices,needsFor} from './model';
import {marketRoute,marketEdgeDays} from './routes';
type ErrorCode=Extract<SimResponse,{type:'error'}>['code'];
export function marketJournal(world:World,kind:string,from:string,to:string,good:MarketTerms['good'],quantity=0,money=0,reason=''){
 const m=world.market!;m.journal.push({id:m.nextId++,date:world.date,kind,from,to,good,quantity,money,reason});m.journal=m.journal.slice(-96);m.revision++;world.economyRevision++;
}
export function contractEnd(date:string,months:number){const [y,m,d]=date.split('-').map(Number) as [number,number,number],last=new Date(Date.UTC(y,m-1+months+1,0)).getUTCDate();return new Date(Date.UTC(y,m-1+months,Math.min(d,last))).toISOString().slice(0,10);}
export function freightUnit(world:World,scenario:Scenario,buyer:string,distance:number){const c=world.countries[buyer]!,b=scenario.balance;return (b.market.feePerUnit+distance*b.market.feePerUnitKm)*Math.max(.5,1-c.modifiers.trade)/(c.government==='merchant-republic'?1+b.trade.merchantBonus:1);}
export function marketQuote(world:World,scenario:Scenario,topology:MilitaryTopology,actor:string|null,terms:MarketTerms,domestic=false){
 const b=scenario.balance,m=world.market,from=m?.warehouses[terms.from],to=m?.warehouses[terms.to],seller=world.ownership[terms.from]??'',buyer=world.ownership[terms.to]??'',index=goodIndex(terms.good),available=from?Math.max(0,from.stock[index]!-(terms.keepReserve?needsFor(world.provinces[terms.from]!,b)[index]!:0)):0;
 const route=from&&to&&seller&&buyer?marketRoute(world,b,topology,terms.from,terms.to,seller,buyer):null,quantity=Math.min(terms.quantity,b.market.maximumShipment),cost=domestic?0:Math.ceil(quantity*terms.price/1000),fee=route?Math.ceil(quantity/1000*freightUnit(world,scenario,buyer,route.distance)):0;
 let error:ErrorCode|null=!actor?'NO_PLAYER':world.military.exercise||!m?'INVALID_COMMAND':!from||!to?'INVALID_PROVINCE':actor!==seller&&actor!==buyer?'NOT_OWNED':world.military.controllers[terms.from]!==seller||world.military.controllers[terms.to]!==buyer?'MARKET_CONTROL':domestic?seller!==buyer||actor!==buyer?'NOT_OWNED':null:seller===buyer?'INVALID_OWNER':null;
 if(!error&&!route)error='NO_ROUTE';if(!error&&terms.quantity>b.market.maximumShipment)error='TRANSPORT_CAPACITY';if(!error&&available<quantity)error='MARKET_NO_SUPPLY';if(!error&&world.countries[buyer]!.treasury<cost+fee)error='INSUFFICIENT_FUNDS';
 if(!error&&!domestic&&[seller,buyer].some(id=>m!.contracts.filter(c=>c.status==='active'&&(c.seller===id||c.buyer===id)&&c.id!==terms.replaces).length>=b.market.maximumContracts))error='LIMIT_REACHED';
 if(!error&&terms.replaces&&!m!.contracts.some(c=>c.id===terms.replaces&&c.status==='active'&&c.seller===seller&&c.buyer===buyer))error='INVALID_COMMAND';
 return {error,seller,buyer,available,quantity,cost,fee,route,lossRate:route?.sea?b.market.seaLoss:b.market.landLoss};
}
export function marketAcceptance(world:World,scenario:Scenario,terms:MarketTerms,target:string,quote?:ReturnType<typeof marketQuote>){
 const b=scenario.balance,index=goodIndex(terms.good),seller=world.ownership[terms.from],buying=target!==seller,id=buying?terms.to:terms.from,w=world.market?.warehouses[id],price=localPrices(world,b,id)[index]!,need=needsFor(world.provinces[id]!,b)[index]!,stock=w?.stock[index]??0;
 const margin=(buying?price/terms.price-1:terms.price/price-1)*100,reserve=buying?stock<need*2?35:stock<need*4?8:-35:stock>need*2?20:0,transport=quote?-(quote.fee/Math.max(1,quote.cost)*100+quote.lossRate*100):0;
 const reasons=[{key:'marketMargin',value:Math.round(margin)},{key:'marketReserve',value:reserve},{key:'marketTransport',value:Math.round(transport)}];return {score:reasons.reduce((n,r)=>n+r.value,0),reasons};
}
function activate(world:World,terms:MarketTerms,seller:string,buyer:string,freight:number){
 const m=world.market!;terms={from:terms.from,to:terms.to,good:terms.good,quantity:terms.quantity,price:terms.price,months:terms.months,keepReserve:terms.keepReserve,replaces:terms.replaces};if(terms.replaces){const old=m.contracts.find(c=>c.id===terms.replaces)!;old.status='replaced';}
 m.contracts.push({...terms,id:m.nextId++,seller,buyer,created:world.date,expires:contractEnd(world.date,terms.months),status:'active',lastResult:'scheduled',freight,sent:0,received:0});m.totals.accepted++;pruneContracts(m);marketJournal(world,'accepted',terms.from,terms.to,terms.good,terms.quantity,0);
}
export function pruneContracts(m:MarketState){const finished=m.contracts.filter(c=>c.status!=='active').slice(-64),active=m.contracts.filter(c=>c.status==='active');m.contracts=[...active,...finished].sort((a,b)=>a.id-b.id);}
export function dispatch(world:World,scenario:Scenario,topology:MilitaryTopology,terms:MarketTerms,quantity:number,contractId:number|null){
 if(!quantity)return false;const m=world.market!,seller=world.ownership[terms.from]!,buyer=world.ownership[terms.to]!,domestic=seller===buyer,q=marketQuote(world,scenario,topology,seller,{...terms,quantity,replaces:contractId},domestic);if(q.error||!q.route||m.shipments.length>=scenario.balance.market.maximumShipments)return false;
 const c=world.countries[buyer]!;c.treasury-=q.cost+q.fee;c.ledger.marketPaid+=q.cost;c.ledger.marketFees+=q.fee;m.ledger.importsPaid+=q.cost;m.ledger.fees+=q.fee;m.warehouses[terms.from]!.stock[goodIndex(terms.good)]!-=quantity;
 m.shipments.push({id:m.nextId++,contractId,seller,buyer,from:terms.from,to:terms.to,good:terms.good,quantity,held:q.cost,fee:q.fee,lossRate:q.lossRate,route:q.route.route,edge:0,remaining:marketEdgeDays(topology,scenario.balance,q.route.route[0]!,q.route.route[1]!),blocked:0,returning:false,created:world.date});m.totals.dispatched++;marketJournal(world,'dispatch',terms.from,terms.to,terms.good,quantity,q.cost+q.fee,domestic?'domestic':'export');return true;
}
export function handleMarket(world:World,scenario:Scenario,topology:MilitaryTopology,command:SimCommand,actor:string|null,human:string|null=world.playerId):ErrorCode|null{
 const m=world.market;if(!actor)return 'NO_PLAYER';if(!m||world.military.exercise)return 'INVALID_COMMAND';
 if(command.type==='marketPropose'){
  const terms=command.terms,q=marketQuote(world,scenario,topology,actor,terms);if(q.error)return q.error;if(m.offers.length>=128)return 'LIMIT_REACHED';
  const target=actor===q.seller?q.buyer:q.seller,response=marketAcceptance(world,scenario,terms,target,q);m.totals.proposed++;
  if(target===human){m.offers.push({...terms,id:m.nextId++,proposer:actor,seller:q.seller,buyer:q.buyer,created:world.date,expires:afterDays(world.date,scenario.balance.market.offerDays),score:response.score,reasons:response.reasons});marketJournal(world,'offered',terms.from,terms.to,terms.good,terms.quantity,0);}
  else if(response.score>=0)activate(world,terms,q.seller,q.buyer,q.fee);else{m.totals.rejected++;marketJournal(world,'rejected',terms.from,terms.to,terms.good,terms.quantity,0,String(response.score));}
  return null;
 }
 if(command.type==='marketRespond'){
  const offer=m.offers.find(o=>o.id===command.offerId);if(!offer||offer.proposer===actor||![offer.seller,offer.buyer].includes(actor))return 'INVALID_COMMAND';
  if(command.accept){const q=marketQuote(world,scenario,topology,actor,offer);if(q.error)return q.error;activate(world,offer,q.seller,q.buyer,q.fee);}else{m.totals.rejected++;marketJournal(world,'declined',offer.from,offer.to,offer.good);}
  m.offers=m.offers.filter(o=>o.id!==offer.id);return null;
 }
 if(command.type==='marketCancel'){
  const c=m.contracts.find(c=>c.id===command.contractId&&c.status==='active');if(!c||![c.seller,c.buyer].includes(actor))return 'INVALID_COMMAND';c.status='cancelled';c.lastResult='cancelled';m.totals.cancelled++;marketJournal(world,'cancelled',c.from,c.to,c.good);return null;
 }
 if(command.type==='marketTransfer'){
  const terms:MarketTerms={...command,price:1,months:1,replaces:null},q=marketQuote(world,scenario,topology,actor,terms,true);if(q.error)return q.error;if(m.shipments.length>=scenario.balance.market.maximumShipments)return 'TRANSPORT_CAPACITY';return dispatch(world,scenario,topology,terms,terms.quantity,null)?null:'INVALID_COMMAND';
 }
 return 'INVALID_COMMAND';
}
