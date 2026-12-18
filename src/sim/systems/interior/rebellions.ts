import {availablePeople,takePeople,settleFormation} from '../population/people';
import {invalidate} from '../../memo';
import type {World,Scenario} from '../../../data/worldSchema';
import type {SeededRandom} from '../../random';
import type {MilitaryTopology} from '../military/topology';
import {strength,engaged,movementDays,blockedEdge,removeFormation} from '../military/rules';
import {daysBetween,syncHostilities} from '../diplomacy/rules';
import {activeRebellions,crisisGroups,recordInterior,refreshModifiers} from './rules';

export function closeRebellion(world:World,scenario:Scenario,id:string,concede:boolean){
 const r=world.interior.rebellions[id];if(!r||r.ended)return;
 for(const f of Object.values(world.military.formations))if(f.owner===id){settleFormation(world,f,scenario.military,'returned',true);removeFormation(world,f.id);}
 for(const [bid,b] of Object.entries(world.military.battles))if(b.attacker===id||b.defender===id)delete world.military.battles[bid];
 for(const [p,s] of Object.entries(world.military.sieges))if(s.attacker===id||s.defender===id)delete world.military.sieges[p];
 for(const p of Object.keys(world.military.controllers))if(world.military.controllers[p]===id)world.military.controllers[p]=world.ownership[p]??null;
 const state=world.interior.countries[r.countryId]!,province=world.provinces[r.provinceId]!;
 r.ended=world.date;r.outcome=concede?'concession':'defeated';
 if(concede&&r.demand==='independence'&&r.targetCountryId&&!Object.values(world.ownership).includes(r.targetCountryId)&&world.ownership[r.provinceId]===r.countryId){world.ownership[r.provinceId]=r.targetCountryId;invalidate();world.military.controllers[r.provinceId]=r.targetCountryId;world.interior.totals.independences++;r.outcome='independence';}
 else if(concede){if(r.demand==='privilege'&&r.group){const group=state.groups[r.group];group.privileged=true;group.loyalty=Math.max(group.loyalty,50);}else province.autonomy=Math.min(scenario.interior.autonomyMaximum,province.autonomy+scenario.interior.concessionAutonomy);world.interior.totals.concessions++;}
 else world.interior.totals.defeated++;
 province.unrest=Math.max(0,province.unrest-(concede?scenario.interior.concessionCalm:scenario.interior.defeatCalm));world.interior.cooldowns[r.provinceId]=world.date;refreshModifiers(world,scenario,r.countryId);recordInterior(world,r.outcome,r.countryId,id);syncHostilities(world);world.military.revision++;
}
export function rebellionMonth(world:World,scenario:Scenario,random:SeededRandom){
 if(world.military.exercise)return;
 const b=scenario.interior;
 for(const p of Object.values(world.provinces).sort((a,b)=>a.id.localeCompare(b.id))){
  const owner=world.ownership[p.id],last=world.interior.cooldowns[p.id];
  if(!owner||!p.population||p.unrest<b.rebellionThreshold||world.military.controllers[p.id]!==owner||activeRebellions(world).length>=b.rebellionMaximumActive||activeRebellions(world,owner).length||last&&daysBetween(last,world.date)<b.rebellionCooldownDays)continue;
  if(random.next()>=b.rebellionMonthlyChance)continue;
  const size=Math.min(b.rebellionMaximumStrength,Math.floor(p.population*b.rebellionPopulationShare),availablePeople(world,owner,scenario.balance,p.id));if(size<b.rebellionMinimumStrength)continue;
  const id=`rebel-${world.interior.nextId++}`,original=world.diplomacy.homelands[p.id],separatist=original&&original!==owner&&!Object.values(world.ownership).includes(original)?original:null,group=crisisGroups(world,scenario,owner)[0]??null;
  world.interior.rebellions[id]={id,countryId:owner,provinceId:p.id,group,demand:separatist?'independence':group?'privilege':'autonomy',targetCountryId:separatist,started:world.date,ended:null,outcome:null,occupationDays:0,initialStrength:size};
  const number=world.military.nextId++,formationId=`f${number}`,unitSize=scenario.military.units.find((u)=>u.id==='levy')!.size,units=[];
  for(let remaining=size;remaining>0;remaining-=unitSize)units.push({id:`u${world.military.nextId++}`,type:'levy' as const,strength:Math.min(unitSize,remaining)});
  world.military.formations[formationId]={id:formationId,owner:id,kind:'army',location:p.id,units,morale:scenario.military.moraleMax,leaderId:null,recruitDays:0,route:[],remainingDays:0,arrivalFrom:null,arrivalDate:null,retreating:false,embarkedOn:null,cargo:[],blockading:false};
  for(const unit of units)takePeople(world,scenario.balance,owner,unit.strength,unit.id,'unit',p.id,true,id);world.military.technology[id]=world.military.technology[owner]??0;world.military.manpowerSpent[id]=size;world.military.casualties[id]=0;world.interior.totals.rebellions++;recordInterior(world,'rebellion',owner,id);syncHostilities(world);world.military.revision++;
 }
}
export function rebellionDay(world:World,scenario:Scenario,topology:MilitaryTopology){
 if(world.military.exercise)return;
 for(const r of activeRebellions(world)){
  if(world.ownership[r.provinceId]!==r.countryId){closeRebellion(world,scenario,r.id,false);continue;}
  const formations=Object.values(world.military.formations).filter((f)=>f.owner===r.id&&strength(f)>0);
  if(!formations.length){closeRebellion(world,scenario,r.id,false);continue;}
  if(world.military.controllers[r.provinceId]===r.id){r.occupationDays++;if(r.occupationDays>=scenario.interior.rebellionVictoryDays){closeRebellion(world,scenario,r.id,true);continue;}}
  for(const f of formations)if(!f.remainingDays&&!f.retreating&&!engaged(world,f.id)&&world.military.controllers[f.location]===r.id){
   const target=topology.landNeighbors(f.location).filter((p)=>world.ownership[p]===r.countryId&&world.military.controllers[p]!==r.id&&!blockedEdge(world,f,f.location,p,topology)).sort((a,b)=>Number(b===r.provinceId)-Number(a===r.provinceId)||a.localeCompare(b))[0];
   if(target){f.route=[target];f.remainingDays=movementDays(world,f,f.location,target,scenario.military,topology);}
  }
 }
}

export function reconcileInteriorOwnership(world:World,scenario:Scenario){
 for(const [id,c] of Object.entries(world.interior.countries)){if(c.mission&&world.ownership[c.mission.provinceId]!==id)c.mission=null;if(c.culturalProgram&&world.ownership[c.culturalProgram.provinceId]!==id)c.culturalProgram=null;}
 for(const r of activeRebellions(world))if(world.ownership[r.provinceId]!==r.countryId)closeRebellion(world,scenario,r.id,false);
}
