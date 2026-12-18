import type {World,Scenario} from '../../../data/worldSchema';
import {emptyPeace} from '../../../data/diplomacySchema';
import type {MilitaryTopology} from '../military/topology';
import {clamp,changeRelation,activeWars,peaceAcceptance,acceptance,daysBetween,transfer,monthlyTransfers} from './rules';
export function diplomacyDay(world:World,scenario:Scenario,topology:MilitaryTopology){
 const d=world.diplomacy,b=scenario.diplomacy;
 for(const mission of d.missions){mission.remaining--;if(!mission.remaining&&mission.action==='improve')changeRelation(world,mission.actor,mission.target,b.improveOpinion,2);}
 if(d.missions.some((m)=>!m.remaining)){d.revision++;world.economyRevision++;}d.missions=d.missions.filter((m)=>m.remaining>0);
 for(const war of activeWars(world)){
  war.days=daysBetween(war.started,world.date);
  for(const r of world.military.reports)if(!war.seenReports.includes(r.id)&&r.ended>=war.started&&(war.attackers.includes(r.attacker)&&war.defenders.includes(r.defender)||war.defenders.includes(r.attacker)&&war.attackers.includes(r.defender))){war.battles.push({id:r.id,date:r.ended,winner:r.winner,location:r.location});if(r.winner)war.battleScore=clamp(war.battleScore+(war.attackers.includes(r.winner)?3:-3),-25,25);for(const [owner,loss] of [[r.attacker,r.attackerLoss],[r.defender,r.defenderLoss]] as const)d.exhaustion[owner]=clamp((d.exhaustion[owner]??0)+loss/10000,0,b.exhaustionMaximum);}
  war.battles=war.battles.slice(-200);war.seenReports=world.military.reports.map((r)=>r.id);
  let attackOccupied=0,defendOccupied=0,attackTotal=0,defendTotal=0,attackBlockades=0,defendBlockades=0;war.occupations=[];war.blockades=[];
  for(const [id,owner] of Object.entries(world.ownership)){if(!owner)continue;const p=world.provinces[id]!,dev=p.development?Object.values(p.development).reduce((a,b)=>a+b,0):0,control=world.military.controllers[id];if(war.attackers.includes(owner)){attackTotal+=dev;if(control&&war.defenders.includes(control)){attackOccupied+=dev;war.occupations.push(id);}if(world.military.blockades[id]?.some((c)=>war.defenders.includes(c))){defendBlockades+=dev;war.blockades.push(id);}}if(war.defenders.includes(owner)){defendTotal+=dev;if(control&&war.attackers.includes(control)){defendOccupied+=dev;war.occupations.push(id);}if(world.military.blockades[id]?.some((c)=>war.attackers.includes(c))){attackBlockades+=dev;war.blockades.push(id);}}}
  const goal=war.target?world.military.controllers[war.target]:null,targetScore=goal&&war.attackers.includes(goal)?Math.min(20,war.days/30):goal&&war.defenders.includes(goal)?-Math.min(20,war.days/30):0;
  war.score=clamp(Math.round(70*(defendOccupied/Math.max(1,defendTotal)-attackOccupied/Math.max(1,attackTotal))+10*(attackBlockades/Math.max(1,defendTotal)-defendBlockades/Math.max(1,attackTotal))+war.battleScore+targetScore),-100,100);
 }
 if(world.date.endsWith('-01')){
  const atWar=new Set(activeWars(world).flatMap((w)=>[...w.attackers,...w.defenders]));
  for(const id of Object.keys(world.countries)){const occupation=Object.keys(world.ownership).filter((p)=>world.ownership[p]===id&&world.military.controllers[p]!==id).length;d.exhaustion[id]=clamp((d.exhaustion[id]??0)+(atWar.has(id)?b.exhaustionMonthly+occupation*.1:-b.exhaustionPeaceRecovery),0,b.exhaustionMaximum);d.reputation[id]=Math.max(0,(d.reputation[id]??0)-.25);}
  d.treaties=d.treaties.filter((t)=>!t.expires||t.expires>world.date);
  for(const p of monthlyTransfers(world,scenario.balance,b).plan)transfer(world,p.from,p.to,p.paid);
  for(const targets of Object.values(d.threat))for(const id of Object.keys(targets))targets[id]=Math.max(0,targets[id]!-b.threatDecayMonthly);
  d.coalitions={};for(const [observer,targets] of Object.entries(d.threat))for(const [target,amount] of Object.entries(targets))if(amount>=b.coalitionThreshold&&Object.values(world.ownership).includes(observer)&&!d.subjects[observer]&&!d.subjects[target]&&observer!==target){const list=d.coalitions[target]??[];list.push(observer);d.coalitions[target]=list;}
  for(const [target,members] of Object.entries(d.coalitions))if(members.length<b.coalitionMinimum)delete d.coalitions[target];else d.coalitions[target]=members.sort();
  // An alliance may dissolve when its disclosed interests no longer support it.
  d.treaties=d.treaties.filter((t)=>t.type!=='alliance'||atWar.has(t.a)||atWar.has(t.b)||acceptance(world,scenario,t.a,t.b,'alliance').score>-20&&acceptance(world,scenario,t.b,t.a,'alliance').score>-20);
  for(const w of activeWars(world)){
   const player=world.playerId;if(!player||![w.attacker,w.defender].includes(player))continue;const other=player===w.attacker?w.defender:w.attacker;
   const willingness=peaceAcceptance(world,scenario,w,player,emptyPeace());if(willingness.score>0&&!d.peaceOffers.some((p)=>p.warId===w.id))d.peaceOffers.push({warId:w.id,from:other,to:player,date:world.date});
  }
  d.revision++;world.economyRevision++;
 }
 // Geometry is deliberately only used in expansion orders, not every daily tick.
 void topology;
}
