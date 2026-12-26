import {crownPartners} from '../court/people';
import type {World,Scenario} from '../../../data/worldSchema';
import {invalidate} from '../../memo';
import type {SimCommand,SimResponse} from '../../protocol';
import type {War,PeaceTerms,DiplomaticAction} from '../../../data/diplomacySchema';
import type {MilitaryTopology} from '../military/topology';
import {refreshBlockades,removeFormation,strength,hostile} from '../military/rules';
import {clamp,changeRelation,activeWars,warAgainst,sameWarSide,treaty,truce,acceptance,diplomatCount,wouldCycle,royalEligible,borderTarget,peaceAcceptance,transfer,syncHostilities,afterDays,pairKey,militaryAccess} from './rules';
type ErrorCode=Extract<SimResponse,{type:'error'}>['code'];
export const diplomacyCommands=new Set(['diplomaticAction','declareWar','offerPeace']);
function nextId(world:World,prefix:string){return `${prefix}${world.diplomacy.nextId++}`;}
export function addTreaty(world:World,a:string,b:string,type:'alliance'|'marriage'|'access'|'guarantee'|'support'|'tribute',scenario:Scenario){if(treaty(world,a,b,type,['access','guarantee','support','tribute'].includes(type)))return;world.diplomacy.treaties.push({id:nextId(world,'t'),a,b,type,started:world.date,expires:type==='tribute'?afterDays(world.date,scenario.diplomacy.tributeMonths*30):null});}
function log(world:World,actor:string,target:string,action:World['diplomacy']['history'][number]['action'],accepted:boolean|null){world.diplomacy.history.push({date:world.date,actor,target,action,accepted});world.diplomacy.history=world.diplomacy.history.slice(-100);world.diplomacy.revision++;world.economyRevision++;}
function betray(world:World,actor:string,scenario:Scenario){world.diplomacy.reputation[actor]=clamp(world.diplomacy.reputation[actor]!+10,0,100);for(const other of Object.keys(world.countries))if(other!==actor)changeRelation(world,actor,other,0,-scenario.diplomacy.betrayalTrust);}
export function addThreat(world:World,scenario:Scenario,topology:MilitaryTopology,actor:string,provinceId:string){const point=topology.point(provinceId),p=world.provinces[provinceId];if(!point||!p?.development)return;const development=Object.values(p.development).reduce((a,b)=>a+b,0);const distanceByCountry=new Map<string,number>();for(const [id,owner] of Object.entries(world.ownership)){if(!owner||owner===actor)continue;const q=topology.point(id);if(!q)continue;const distance=Math.hypot(q[0]-point[0],q[1]-point[1]);distanceByCountry.set(owner,Math.min(distanceByCountry.get(owner)??Infinity,distance));}for(const [observer,distance] of distanceByCountry)if(distance<=scenario.diplomacy.threatRadiusKm){const threat=world.diplomacy.threat[observer]??{};const amount=development*scenario.diplomacy.threatPerDevelopment*(1-distance/scenario.diplomacy.threatRadiusKm/2);threat[actor]=clamp((threat[actor]??0)+amount,0,100);world.diplomacy.threat[observer]=threat;changeRelation(world,actor,observer,-amount/2);}}
export function startWar(world:World,scenario:Scenario,topology:MilitaryTopology,actor:string,target:string,cause:War['cause'],provinceId:string|null):ErrorCode|null {
 if(!world.countries[target]||actor===target||!Object.values(world.ownership).includes(target))return 'INVALID_OWNER';if(warAgainst(world,actor,target)||sameWarSide(world,actor,target))return 'INVALID_DIPLOMACY';if(truce(world,actor,target,scenario))return 'TRUCE';if(crownPartners(world,scenario,actor).includes(target))return 'SHARED_CROWN';
 if(world.diplomacy.subjects[actor]&&!(cause==='independence'&&world.diplomacy.subjects[actor]===target))return 'NO_CASUS';
 if(cause==='border'&&!borderTarget(world,actor,target,provinceId,topology)||cause==='independence'&&world.diplomacy.subjects[actor]!==target||cause==='rival'&&world.diplomacy.rivals[actor]!==target||provinceId!==null&&world.ownership[provinceId]!==target)return 'NO_CASUS';
 const attackers=[actor],defenders=[target];
 function join(id:string,side:string[],opposite:string[]){if(!world.countries[id]||!Object.values(world.ownership).includes(id)||side.includes(id)||opposite.includes(id)||activeWars(world).some((w)=>side.some((a)=>w.attackers.includes(a)&&w.defenders.includes(id)||w.defenders.includes(a)&&w.attackers.includes(id))||opposite.some((a)=>w.attackers.includes(a)&&w.attackers.includes(id)||w.defenders.includes(a)&&w.defenders.includes(id))))return false;side.push(id);return true;}
 for(const t of world.diplomacy.treaties){if(t.type==='alliance'&&[t.a,t.b].includes(target)){const ally=t.a===target?t.b:t.a;const accepts=acceptance(world,scenario,target,ally,'alliance').score>0;if(accepts)join(ally,defenders,attackers);else{changeRelation(world,target,ally,-10,-scenario.diplomacy.betrayalTrust);log(world,ally,target,'declinedCall',false);}}if(t.type==='guarantee'&&t.b===target)join(t.a,defenders,attackers);if(t.type==='support'&&cause==='independence'&&t.b===actor)join(t.a,attackers,defenders);}
 for(const partner of crownPartners(world,scenario,target))join(partner,defenders,attackers);
 for(const ally of world.diplomacy.coalitions[actor]??[])join(ally,defenders,attackers);
 for(const t of world.diplomacy.treaties)if(t.type==='alliance'&&[t.a,t.b].includes(actor)){const ally=t.a===actor?t.b:t.a;if(acceptance(world,scenario,actor,ally,'alliance').score>0)join(ally,attackers,defenders);}
 let added=true;while(added){added=false;for(const [subject,overlord] of Object.entries(world.diplomacy.subjects)){if(subject===actor&&cause==='independence')continue;if(defenders.includes(subject))added=join(overlord,defenders,attackers)||added;if(attackers.includes(overlord))added=join(subject,attackers,defenders)||added;else if(defenders.includes(overlord))added=join(subject,defenders,attackers)||added;}}
 if(attackers.some((a)=>defenders.includes(a)))return 'INVALID_DIPLOMACY';
 if(treaty(world,actor,target,'alliance')){world.diplomacy.treaties=world.diplomacy.treaties.filter((t)=>t.type!=='alliance'||pairKey(t.a,t.b)!==pairKey(actor,target));betray(world,actor,scenario);}
 if(cause==='none'){const c=world.countries[actor]!;c.stability=Math.max(-3,c.stability-scenario.diplomacy.noCauseStability);c.prestige=clamp(c.prestige-scenario.diplomacy.noCausePrestige,-100,100);world.diplomacy.reputation[actor]=clamp(world.diplomacy.reputation[actor]!+scenario.diplomacy.noCauseReputation,0,100);}
 const id=nextId(world,'w');world.diplomacy.wars[id]={id,attacker:actor,defender:target,attackers:attackers.sort(),defenders:defenders.sort(),cause,target:provinceId,started:world.date,days:0,score:0,battleScore:0,seenReports:world.military.reports.map((r)=>r.id),battles:[],occupations:[],blockades:[],ended:null,winner:null};invalidate();
 for(const a of attackers)for(const b of defenders){changeRelation(world,a,b,-30,-5);const r=world.diplomacy.relations[pairKey(a,b)]!;r.wars++;}syncHostilities(world);log(world,actor,target,'declareWar',true);return null;
}
export function validatePeace(world:World,scenario:Pick<Scenario,'diplomacy'>,war:War,winner:string,terms:PeaceTerms,voluntary=false):ErrorCode|null {
 const win=war.attackers.includes(winner)?war.attackers:war.defenders,lose=war.attackers.includes(winner)?war.defenders:war.attackers,loser=war.attackers.includes(winner)?war.defender:war.attacker;
 if(new Set(terms.provinces).size!==terms.provinces.length||new Set(terms.releaseSubjects).size!==terms.releaseSubjects.length||new Set(terms.releaseNations).size!==terms.releaseNations.length)return 'INVALID_PEACE';
 if(terms.provinces.some((id)=>!world.provinces[id]?.development||!lose.includes(world.ownership[id]??'')||!voluntary&&!win.includes(world.military.controllers[id]??'')))return 'INVALID_PEACE';
 if(terms.reparations>world.countries[loser]!.treasury)return 'INSUFFICIENT_FUNDS';
 if(terms.independence&&world.diplomacy.subjects[winner]!==loser)return 'INVALID_PEACE';
 if(terms.releaseSubjects.some((id)=>world.diplomacy.subjects[id]!==loser))return 'INVALID_PEACE';
 for(const nation of terms.releaseNations){const cells=Object.keys(world.ownership).filter((id)=>world.diplomacy.homelands[id]===nation&&world.ownership[id]===loser);if(!world.countries[nation]||nation===winner||nation===loser||Object.values(world.ownership).includes(nation)||!cells.length||cells.some((id)=>terms.provinces.includes(id)))return 'INVALID_PEACE';}
 if(terms.vassalize&&(terms.independence||terms.releaseSubjects.length||terms.releaseNations.length||world.diplomacy.subjects[loser]&&world.diplomacy.subjects[loser]!==winner||wouldCycle(world,loser,winner)||Object.keys(world.ownership).filter((id)=>world.ownership[id]===loser).every((id)=>terms.provinces.includes(id))))return 'INVALID_PEACE';
 const proposal=peaceAcceptance(world,scenario,war,winner,terms);if(!Number.isFinite(proposal.cost)||proposal.cost>100)return 'INVALID_PEACE';return null;
}
function withdraw(world:World,topology:MilitaryTopology){for(const f of Object.values(world.military.formations)){if(f.kind!=='army'||f.embarkedOn)continue;const owner=world.ownership[f.location];if(owner&&(militaryAccess(world,f.owner,owner)||hostile(world,f.owner,owner)))continue;const own=Object.keys(world.ownership).filter((id)=>world.ownership[id]===f.owner).sort((a,b)=>{const p=topology.point(f.location)!,x=topology.point(a)!,y=topology.point(b)!;return Math.hypot(p[0]-x[0],p[1]-x[1])-Math.hypot(p[0]-y[0],p[1]-y[1])||a.localeCompare(b);});f.route=[];f.remainingDays=0;f.retreating=false;if(own[0])f.location=own[0];else{world.military.casualties[f.owner]!+=strength(f);removeFormation(world,f.id);}}}
export function concludePeace(world:World,scenario:Scenario,topology:MilitaryTopology,war:War,winner:string,terms:PeaceTerms){
 const loser=war.attackers.includes(winner)?war.defender:war.attacker;
 for(const id of terms.provinces){world.ownership[id]=winner;invalidate();addThreat(world,scenario,topology,winner,id);}
 transfer(world,loser,winner,terms.reparations);
 if(terms.independence)delete world.diplomacy.subjects[winner];for(const subject of terms.releaseSubjects)delete world.diplomacy.subjects[subject];
 for(const nation of terms.releaseNations)for(const id of Object.keys(world.ownership))if(world.diplomacy.homelands[id]===nation&&world.ownership[id]===loser){world.ownership[id]=nation;invalidate();}
 if(terms.annulAlliances)world.diplomacy.treaties=world.diplomacy.treaties.filter((t)=>t.type!=='alliance'||t.a!==loser&&t.b!==loser);if(terms.renounceRival)world.diplomacy.rivals[loser]=null;if(terms.vassalize)world.diplomacy.subjects[loser]=winner;if(terms.tribute)addTreaty(world,loser,winner,'tribute',scenario);
 war.ended=world.date;invalidate();war.winner=winner;world.ai.peaceOffers=world.ai.peaceOffers.filter((p)=>p.warId!==war.id);syncHostilities(world);
 for(const [id,controller] of Object.entries(world.military.controllers)){const owner=world.ownership[id];if(owner===controller||owner&&controller&&hostile(world,owner,controller))continue;world.military.controllers[id]=owner??null;}
 for(const [id,battle] of Object.entries(world.military.battles))if(!hostile(world,battle.attacker,battle.defender)&&!world.military.exercise)delete world.military.battles[id];
 for(const [id,siege] of Object.entries(world.military.sieges))if(!hostile(world,siege.attacker,siege.defender)&&!world.military.exercise)delete world.military.sieges[id];
 for(const f of Object.values(world.military.formations))if(f.kind==='army'&&f.route.some((id)=>{const owner=world.ownership[id];return !owner||!militaryAccess(world,f.owner,owner)&&!hostile(world,f.owner,owner);})){f.route=[];f.remainingDays=0;f.retreating=false;}
 withdraw(world,topology);refreshBlockades(world,topology);world.military.revision++;world.diplomacy.peaceOffers=world.diplomacy.peaceOffers.filter((p)=>p.warId!==war.id);log(world,winner,loser,'peace',true);
}
export function handleDiplomacy(world:World,scenario:Scenario,topology:MilitaryTopology,command:SimCommand,awaitHuman?:string|null):ErrorCode|null {
 const actor=world.playerId;if(!actor)return 'NO_PLAYER';
 if(command.type==='declareWar')return startWar(world,scenario,topology,actor,command.targetId,command.cause,command.provinceId);
 if(command.type==='offerPeace'){const w=world.diplomacy.wars[command.warId];if(!w||w.ended||![w.attacker,w.defender].includes(actor))return 'INVALID_PEACE';const opponent=actor===w.attacker?w.defender:w.attacker,winner=command.beneficiary==='self'?actor:opponent;const error=validatePeace(world,scenario,w,winner,command.terms,command.beneficiary==='opponent');if(error)return error;if(command.beneficiary==='self'&&peaceAcceptance(world,scenario,w,winner,command.terms).score<=0)return 'PEACE_REJECTED';concludePeace(world,scenario,topology,w,winner,command.terms);return null;}
 if(command.type!=='diplomaticAction')return 'INVALID_COMMAND';const target=command.targetId,action=command.action;
 if(!world.countries[target]||target===actor||!Object.values(world.ownership).includes(target))return 'INVALID_OWNER';
 if(diplomatCount(world,actor,scenario)<=0)return 'DIPLOMAT_BUSY';const country=world.countries[actor]!;if(country.power.diplomacy<scenario.diplomacy.actionPower)return 'INSUFFICIENT_POWER';
 if(world.diplomacy.missions.some((m)=>m.actor===actor&&m.target===target&&m.action===action))return 'DIPLOMAT_BUSY';
 const stateError=validateDiplomaticState(world,scenario,topology,actor,target,action,command.provinceId);if(stateError)return stateError;
 country.power.diplomacy-=scenario.diplomacy.actionPower;country.powerLedger.spent.diplomacy+=scenario.diplomacy.actionPower;
 world.diplomacy.missions.push({id:nextId(world,'m'),actor,target,action,remaining:scenario.diplomacy.missionDays});
 const negotiated=['alliance','marriage','access','vassal','tribute','threaten'].includes(action);const accepted=!negotiated||acceptance(world,scenario,actor,target,action).score>0;
 if(awaitHuman===target&&negotiated){world.ai.diplomaticOffers.push({id:world.ai.nextId++,from:actor,to:target,date:world.date,action,provinceId:command.provinceId??null});log(world,actor,target,action,null);world.ai.revision++;return null;}
 if(accepted)applyDiplomaticEffect(world,scenario,topology,actor,target,action,command.provinceId);
 log(world,actor,target,action,accepted);return null;
}

export function validateDiplomaticState(world:World,scenario:Scenario,topology:MilitaryTopology,actor:string,target:string,action:DiplomaticAction,provinceId?:string|null):ErrorCode|null {
 if(!world.countries[target]||actor===target||!Object.values(world.ownership).includes(target))return 'INVALID_OWNER';
 if(warAgainst(world,actor,target)&&!['insult','rival'].includes(action))return 'INVALID_DIPLOMACY';
 if(action==='breakAlliance'&&!treaty(world,actor,target,'alliance')||action==='marriage'&&(!royalEligible(world,actor)||!royalEligible(world,target))||action==='support'&&!world.diplomacy.subjects[target]||action==='vassal'&&(world.diplomacy.subjects[target]||world.diplomacy.subjects[actor]||wouldCycle(world,target,actor)))return 'INVALID_DIPLOMACY';
 if(['alliance','marriage','access','guarantee','support'].includes(action)&&treaty(world,actor,target,action,['access','guarantee','support'].includes(action)))return 'INVALID_DIPLOMACY';
 if(action==='threaten'&&(!borderTarget(world,actor,target,provinceId??null,topology)||truce(world,actor,target,scenario)))return 'NO_CASUS';
 return null;
}
export function applyDiplomaticEffect(world:World,scenario:Scenario,topology:MilitaryTopology,actor:string,target:string,action:DiplomaticAction,provinceId?:string|null){
 if(action==='insult')changeRelation(world,actor,target,-scenario.diplomacy.insultOpinion,-5);else if(action==='rival'){world.diplomacy.rivals[actor]=target;changeRelation(world,actor,target,-30);}else if(action==='breakAlliance'){world.diplomacy.treaties=world.diplomacy.treaties.filter((t)=>t.type!=='alliance'||pairKey(t.a,t.b)!==pairKey(actor,target));betray(world,actor,scenario);}else if(action==='vassal'){world.diplomacy.subjects[target]=actor;}else if(action==='tribute'){addTreaty(world,target,actor,'tribute',scenario);}else if(action==='threaten'){const id=provinceId!;world.ownership[id]=actor;invalidate();world.military.controllers[id]=actor;addThreat(world,scenario,topology,actor,id);world.military.revision++;}else if(action!=='improve')addTreaty(world,actor,target,action as 'alliance'|'marriage'|'access'|'guarantee'|'support',scenario);
}
