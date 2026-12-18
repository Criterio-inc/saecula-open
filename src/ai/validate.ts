import {commandSchema} from '../sim/protocol';
import type {World,Scenario} from '../data/worldSchema';
export function validAi(world:World,scenario:Scenario){
 const ai=world.ai,keys=(o:object)=>Object.keys(o).sort().join('|'),date=(d:string|null)=>d===null||d>=world.startDate&&d<=world.date;
 if(keys(ai.countries)!==keys(world.countries)||keys(ai.bankruptcies)!==keys(world.countries)||!date(ai.lastTactical)||ai.log.length>scenario.ai.logLimit)return false;
 const ids=new Set<number>();for(const [id,c] of Object.entries(ai.countries)){if(c.home&&!world.provinces[c.home]||c.target&&!world.countries[c.target]&&!world.provinces[c.target]||!date(c.lastDecision)||!date(c.lastWar))return false;if(c.homeSource==='none'&&c.home!==null||c.homeSource!=='none'&&c.home===null)return false;void id;}
 for(const p of ai.peaceOffers){const w=world.diplomacy.wars[p.warId];if(!w||w.ended||!world.countries[p.from]||!world.countries[p.to]||p.from===p.to||![w.attacker,w.defender].includes(p.from)||![w.attacker,w.defender].includes(p.to)||!date(p.date)||ids.has(p.id)||p.id>=ai.nextId)return false;ids.add(p.id);}
 for(const p of ai.diplomaticOffers){if(!world.countries[p.from]||!world.countries[p.to]||p.from===p.to||!['alliance','marriage','access','vassal','tribute','threaten'].includes(p.action)||p.provinceId&&!world.provinces[p.provinceId]||!date(p.date)||ids.has(p.id)||p.id>=ai.nextId)return false;ids.add(p.id);}
 for(const l of ai.log){if(!world.countries[l.countryId]||!date(l.date)||l.id>=ai.nextId||ids.has(l.id))return false;ids.add(l.id);if(l.order){try{const checked=commandSchema.safeParse(JSON.parse(l.order));if(!checked.success)return false;const parsed=checked.data;if(['setOwner','restore','initialize','advanceDays','timeControl','chooseCountry','setAiMode','beginExercise','respondAiOffer'].includes(parsed.type))return false;}catch{return false;}}}
 return Object.values(ai.totals.failureReasons).reduce((a,b)=>a+b,0)===ai.totals.failedOrders&&ai.totals.failedOrders<=ai.totals.orders&&ai.totals.orders<=ai.totals.decisions&&Object.values(ai.bankruptcies).reduce((a,b)=>a+b,0)===ai.totals.bankruptcies;
}
