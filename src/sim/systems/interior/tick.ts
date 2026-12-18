import {governanceMonth} from '../governance/projects';
import {loyaltyTarget} from '../governance/model';
import {estates} from '../../../data/interiorSchema';
import {applyGroupIdentity} from '../population/people';
import type {World,Scenario} from '../../../data/worldSchema';
import type {SeededRandom} from '../../random';
import {unrestBreakdown,recordInterior} from './rules';
import {rebellionMonth} from './rebellions';
export function interiorMonth(world:World,scenario:Scenario,random:SeededRandom){
 if(world.military.exercise)return;
 const b=scenario.interior;
 governanceMonth(world,scenario,random);
 for(const [id,state] of Object.entries(world.interior.countries)){
  if(!Object.values(world.ownership).includes(id))continue;
  for(const key of estates){const group=state.groups[key],target=loyaltyTarget(world,scenario,id,key).target;group.loyalty=Math.round(Math.max(0,Math.min(100,group.loyalty+Math.max(-b.loyaltyRecovery,Math.min(b.loyaltyRecovery,target-group.loyalty))))*100)/100;}
  const program=state.culturalProgram;if(program){if(world.ownership[program.provinceId]!==id)state.culturalProgram=null;else if(world.military.controllers[program.provinceId]===id){program.remainingMonths--;if(!program.remainingMonths){const p=world.interior.provinces[program.provinceId]!;p.culture=program.culture;p.cultureOrigin='gameplay';applyGroupIdentity(world.provinces[program.provinceId]!,'culture',program.culture);state.culturalProgram=null;recordInterior(world,'culture',id,program.provinceId);}}}

 }
 for(const p of Object.values(world.provinces)){const owner=world.ownership[p.id];if(!owner)continue;const total=unrestBreakdown(world,scenario,p.id).total;p.unrest=Math.round(Math.max(0,Math.min(100,p.unrest+total))*100)/100;}
 rebellionMonth(world,scenario,random);world.interior.revision++;world.economyRevision++;
}

export function interiorDay(world:World,scenario:Scenario){
 if(world.military.exercise)return;
 for(const [id,state] of Object.entries(world.interior.countries)){
  const mission=state.mission;if(!mission)continue;
  if(world.ownership[mission.provinceId]!==id){state.mission=null;world.interior.revision++;continue;}
  if(world.military.controllers[mission.provinceId]!==id)continue;
  mission.remainingMonths=Math.round((mission.remainingMonths-(1+world.countries[id]!.modifiers.conversion)/30)*1e8)/1e8;
  if(mission.remainingMonths<=0){const p=world.interior.provinces[mission.provinceId]!;p.religion=mission.religion;p.religionOrigin='gameplay';applyGroupIdentity(world.provinces[mission.provinceId]!,'religion',mission.religion);world.provinces[mission.provinceId]!.unrest=Math.max(0,world.provinces[mission.provinceId]!.unrest-scenario.interior.missionCalm);state.mission=null;world.interior.totals.conversions++;recordInterior(world,'conversion',id,mission.provinceId);world.economyRevision++;}
  world.interior.revision++;
 }
}
