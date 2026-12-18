import {marketGoods,zeroGoods} from '../../../data/marketSchema';
import type {World,Scenario} from '../../../data/worldSchema';
import type {MilitaryTopology} from '../military/topology';
import {basePrices,goodIndex} from './model';
import {marketEdgeDays} from './routes';
import {contractEnd} from './orders';
import {afterDays} from '../diplomacy/rules';
export function validMarket(world:World,scenario:Scenario,topology:MilitaryTopology|undefined,baseline?:World['market']){
 const m=world.market,b=scenario.balance;if(!m)return false;const exact=(a:object,c:object)=>Object.keys(a).sort().join('|')===Object.keys(c).sort().join('|'),date=(s:string)=>s>=world.startDate&&s<=world.date;
 if(baseline&&(!exact(m.warehouses,baseline.warehouses)||!exact(m.prices,baseline.prices)||JSON.stringify(m.ledger.opening)!==JSON.stringify(baseline.ledger.opening)))return false;
 const held=zeroGoods();let escrow=0;const ids=[...m.offers,...m.contracts,...m.shipments,...m.journal].map(x=>x.id);if(new Set(ids).size!==ids.length||ids.some(id=>id>=m.nextId))return false;
 const prices=basePrices(b);for(const values of Object.values(m.prices))if(values.some((n,i)=>n<Math.ceil(prices[i]!*b.trade.minimumPriceFactor)||n>Math.floor(prices[i]!*b.trade.maximumPriceFactor)))return false;
 for(const [id,w] of Object.entries(m.warehouses)){if(!world.provinces[id]?.households||!m.prices[w.region]||baseline&&w.region!==baseline.warehouses[id]?.region||w.productionRemainder.some(n=>n<0||n>=1)||w.last&&(!date(w.last.date)||w.last.spent>w.last.budget))return false;w.stock.forEach((n,i)=>held[i]!+=n);}
 for(const id in world.provinces)if(Boolean(world.provinces[id]!.households)!==Boolean(m.warehouses[id]))return false;
 for(const c of m.contracts){if(!world.countries[c.seller]||!world.countries[c.buyer]||c.seller===c.buyer||!m.warehouses[c.from]||!m.warehouses[c.to]||!date(c.created)||c.expires!==contractEnd(c.created,c.months)||c.quantity>b.market.maximumShipment||c.received>c.sent)return false;}
 for(const id in world.countries)if(m.contracts.filter(c=>c.status==='active'&&(c.seller===id||c.buyer===id)).length>b.market.maximumContracts)return false;
 for(const o of m.offers)if(!world.countries[o.proposer]||![o.seller,o.buyer].includes(o.proposer)||!m.warehouses[o.from]||!m.warehouses[o.to]||!date(o.created)||o.expires!==afterDays(o.created,b.market.offerDays))return false;
 for(const s of m.shipments){if(!topology)return false;if(!world.countries[s.seller]||!world.countries[s.buyer]||!m.warehouses[s.from]||!m.warehouses[s.to]||!date(s.created)||s.edge>=s.route.length-1||s.remaining<1||s.remaining>marketEdgeDays(topology,b,s.route[s.edge]!,s.route[s.edge+1]!)||s.blocked>=b.market.blockedDays||s.returning&&s.held>0||(!s.returning&&(s.route[0]!==s.from||s.route.at(-1)!==s.to))||s.returning&&s.route.at(-1)!==s.from)return false;
  for(let i=1;i<s.route.length;i++){const a=s.route[i-1]!,c=s.route[i]!,adj=topology.sea.has(a)?[...topology.sea.get(a)!.neighbors,...topology.sea.get(a)!.coasts]:[...topology.landNeighbors(a),...(topology.coastNodes.get(a)??[])];if(!adj.includes(c))return false;}
  held[goodIndex(s.good)]!+=s.quantity;escrow+=s.held;
 }
 for(let i=0;i<marketGoods.length;i++)if((m.ledger.opening[i]!+m.ledger.produced[i]!)!==held[i]!+m.ledger.consumed[i]!+m.ledger.spoiled[i]!+m.ledger.lost[i]!)return false;
 if(m.ledger.endowment!==m.ledger.householdSpent+m.ledger.householdExpired||m.ledger.importsPaid!==m.ledger.refunded+m.ledger.sellerReceived+escrow)return false;
 const countries=Object.values(world.countries),sum=(key:'marketPaid'|'marketReceived'|'marketRefunded'|'marketFees'|'production')=>countries.reduce((n,c)=>n+c.ledger[key],0);
 if(sum('marketPaid')!==m.ledger.importsPaid||sum('marketReceived')!==m.ledger.sellerReceived||sum('marketRefunded')!==m.ledger.refunded||sum('marketFees')!==m.ledger.fees||!world.military.exercise&&sum('production')!==m.ledger.householdSpent)return false;
 return m.history.every((h,i)=>date(h.date)&&(i===0||h.date>m.history[i-1]!.date))&&m.journal.every(j=>date(j.date));
}
