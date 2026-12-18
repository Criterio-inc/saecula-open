import type {World,Balance} from '../../../data/worldSchema';
import {supplyQuote,populationQuote,type PopulationAction} from './rules';
import {recordPopulation,roleGroup,syncPopulation} from './people';
export function populationOrder(world:World,balance:Balance,provinceId:string,action:PopulationAction){const q=populationQuote(world,balance,world.playerId,provinceId,action);if(q.error)return q.error;const c=world.countries[world.playerId!]!,p=world.provinces[provinceId]!,h=p.households!;c.treasury-=q.cost;c.ledger.population+=q.cost;c.power.administration-=q.power;c.powerLedger.spent.administration+=q.power;if(action.kind==='aid')h.aidMonths=q.months;else h.project={owner:c.id,from:action.from,to:action.to,people:q.people,remaining:q.months};recordPopulation(world,p,action.kind,q.people,q.cost);world.economyRevision++;return null;}
export function populationMonth(world:World,balance:Balance,quotes:Map<string,ReturnType<typeof supplyQuote>>){
 if(world.military.exercise)return;
 const b=balance.population;
 for(const p of Object.values(world.provinces)){const h=p.households,q=quotes.get(p.id);if(!h||!q)continue;h.supply=q.supply;let born=0,died=0;
  for(const g of h.groups){const civilians=g.count-g.inService,rawBirth=civilians*b.birthRate+g.birthRemainder,rawDeath=civilians*(b.deathRate+(1-q.supply/100)*b.deprivationDeathRate)+g.deathRemainder,birth=Math.floor(rawBirth),death=Math.min(civilians,Math.floor(rawDeath));g.birthRemainder=rawBirth-birth;g.deathRemainder=rawDeath-Math.floor(rawDeath);g.count+=birth-death;g.born+=birth;g.died+=death;born+=birth;died+=death;}
  syncPopulation(p);
  if(h.aidMonths)h.aidMonths--;
  const project=h.project;if(project&&world.military.controllers[p.id]===project.owner){project.remaining--;if(!project.remaining){const from=roleGroup(p,project.from)!,to=roleGroup(p,project.to)!,people=Math.max(0,Math.min(project.people,from.count-from.inService,Math.floor(p.population!*b.targetMaximum)-to.count));from.count-=people;from.movedOut+=people;to.count+=people;to.movedIn+=people;h.project=null;recordPopulation(world,p,'completed',people);}}
  h.history.push({date:world.date,people:p.population!,born,died,supply:q.supply});h.history=h.history.slice(-6);
 }
 world.demography.revision++;world.economyRevision++;
}
export function reconcilePopulation(world:World){for(const p of Object.values(world.provinces)){const h=p.households;if(h?.project&&h.project.owner!==world.ownership[p.id]){h.project=null;recordPopulation(world,p,'cancelled');}}}
export function preparePopulationMonth(world:World,balance:Balance){return new Map(Object.values(world.provinces).map(p=>[p.id,(()=>{const q=supplyQuote(world,balance,p),last=world.market?.warehouses[p.id]?.last;return q&&last?.date===world.date?{...q,supply:last.supply,unrest:(1-last.supply/100)*balance.population.unrestMaximum}:q;})()]));}
