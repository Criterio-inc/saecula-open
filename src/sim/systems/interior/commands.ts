import {beginPoliticalProject,cancelPoliticalProject} from '../governance/projects';
import type {World,Scenario} from '../../../data/worldSchema';
import type {SimCommand,SimResponse} from '../../protocol';
import {researchQuote,traditionQuote,missionQuote,placateCost,refreshModifiers,recordInterior} from './rules';
import {closeRebellion} from './rebellions';
type ErrorCode=Extract<SimResponse,{type:'error'}>['code'];
export const interiorCommands=new Set(['politicalReform','politicalGovernment','politicalCancel','startCulturalProgram','cancelCulturalProgram','centralize','estatePrivilege','placateEstate','grantAutonomy','setTolerance','adoptFaith','setPrimaryCulture','acceptCulture','startMission','cancelMission','researchTechnology','advanceTradition','advanceNationalTradition','concedeRebellion']);
export function handleInterior(world:World,scenario:Scenario,command:SimCommand):ErrorCode|null {
 const id=world.playerId,c=id?world.countries[id]:null,state=id?world.interior.countries[id]:null,b=scenario.interior;
 if(!id||!c||!state)return 'NO_PLAYER';if(world.military.exercise)return 'LIMIT_REACHED';
 const pay=(coins:number,power:number,kind:'administration'|'diplomacy'|'military'):ErrorCode|null=>{if(c.treasury<coins)return 'INSUFFICIENT_FUNDS';if(c.power[kind]<power)return 'INSUFFICIENT_POWER';c.treasury-=coins;c.ledger.interior+=coins;c.power[kind]-=power;c.powerLedger.spent[kind]+=power;return null;};
 if(command.type==='politicalReform')return beginPoliticalProject(world,scenario,id,{kind:'reform',target:command.reformId,grant:false});
 if(command.type==='politicalGovernment')return beginPoliticalProject(world,scenario,id,{kind:'government',target:command.government,grant:false});
 if(command.type==='politicalCancel')return cancelPoliticalProject(world,id);
 if(command.type==='centralize')return beginPoliticalProject(world,scenario,id,{kind:'centralize',target:'',grant:false});
 if(command.type==='estatePrivilege')return beginPoliticalProject(world,scenario,id,{kind:'privilege',target:command.group,grant:command.grant});
 if(command.type==='placateEstate'){
  const group=state.groups[command.group];if(group.loyalty>=90)return 'LIMIT_REACHED';const error=pay(placateCost(world,scenario,id),b.placatePower,'diplomacy');if(error)return error;group.loyalty=Math.min(100,group.loyalty+b.placateLoyalty);recordInterior(world,'placate',id,command.group);
 }else if(command.type==='grantAutonomy'){
  const p=world.provinces[command.provinceId];if(!p)return 'INVALID_PROVINCE';if(world.ownership[p.id]!==id)return 'NOT_OWNED';if(p.autonomy>=b.autonomyMaximum)return 'LIMIT_REACHED';const error=pay(0,b.autonomyPower,'administration');if(error)return error;p.autonomy=Math.min(b.autonomyMaximum,p.autonomy+b.autonomyStep);p.unrest=Math.max(0,p.unrest-b.autonomyCalm);
 }else if(command.type==='setTolerance'){
  if(state.tolerance===command.value)return 'LIMIT_REACHED';const error=pay(0,b.tolerancePower,'diplomacy');if(error)return error;state.tolerance=command.value;state.groups.clergy.loyalty=Math.max(0,state.groups.clergy.loyalty-b.toleranceClergyLoyalty);
 }else if(command.type==='adoptFaith'){
  if(!scenario.identity.religions.some((r)=>r.id===command.religion))return 'INVALID_COMMAND';if(scenario.identity.religions.find((r)=>r.id===command.religion)!.availableYear>Number(world.date.slice(0,4))||state.faith===command.religion||state.mission)return 'LIMIT_REACHED';const error=pay(0,b.faithPower,'administration');if(error)return error;state.faith=command.religion;state.faithOrigin='gameplay';c.stability=Math.max(-3,c.stability-b.faithStability);state.groups.clergy.loyalty=Math.max(0,state.groups.clergy.loyalty-b.faithClergyLoyalty);recordInterior(world,'faith',id,command.religion);
 }else if(command.type==='setPrimaryCulture'||command.type==='acceptCulture'){
  if(!scenario.identity.cultures.some((r)=>r.id===command.culture))return 'INVALID_COMMAND';if(command.type==='setPrimaryCulture'&&state.culturalProgram)return 'LIMIT_REACHED';if(state.primaryCulture===command.culture||state.acceptedCultures.includes(command.culture))return 'LIMIT_REACHED';if(command.type==='acceptCulture'&&state.acceptedCultures.length>=b.maximumAcceptedCultures)return 'LIMIT_REACHED';const error=pay(0,b.acceptCulturePower,'diplomacy');if(error)return error;if(command.type==='setPrimaryCulture'){state.primaryCulture=command.culture;state.primaryCultureOrigin='gameplay';}else state.acceptedCultures.push(command.culture);recordInterior(world,'culture',id,command.culture);
 }else if(command.type==='startMission'){
  if(!world.provinces[command.provinceId])return 'INVALID_PROVINCE';if(world.ownership[command.provinceId]!==id||world.military.controllers[command.provinceId]!==id)return 'NOT_OWNED';if(!state.faith||state.mission||world.interior.provinces[command.provinceId]!.religion===state.faith)return 'LIMIT_REACHED';const quote=missionQuote(world,scenario,id),error=pay(quote.coins,quote.power,'administration');if(error)return error;state.mission={provinceId:command.provinceId,religion:state.faith,remainingMonths:b.missionMonths,totalMonths:b.missionMonths,started:world.date};
 }else if(command.type==='startCulturalProgram'){
  if(!world.provinces[command.provinceId])return 'INVALID_PROVINCE';if(world.ownership[command.provinceId]!==id||world.military.controllers[command.provinceId]!==id)return 'NOT_OWNED';if(!state.primaryCulture||state.culturalProgram||world.interior.provinces[command.provinceId]!.culture===state.primaryCulture)return 'LIMIT_REACHED';const error=pay(b.missionCoins,b.missionPower,'diplomacy');if(error)return error;state.culturalProgram={provinceId:command.provinceId,culture:state.primaryCulture,remainingMonths:b.missionMonths,totalMonths:b.missionMonths,started:world.date};
 }else if(command.type==='cancelCulturalProgram'){if(!state.culturalProgram)return 'LIMIT_REACHED';state.culturalProgram=null;
 }else if(command.type==='cancelMission'){if(!state.mission)return 'LIMIT_REACHED';state.mission=null;
 }else if(command.type==='researchTechnology'){
  const quote=researchQuote(world,scenario,id,command.track);if(!quote.item)return 'LIMIT_REACHED';const error=pay(quote.coins,quote.power,command.track);if(error)return error;state.technology[command.track]++;world.interior.totals.research++;recordInterior(world,'research',id,command.track);
 }else if(command.type==='advanceTradition'){
  const q=traditionQuote(world,scenario,id,command.groupId);if(!q.group)return 'INVALID_COMMAND';if(!q.item||!state.traditions[command.groupId]&&Object.keys(state.traditions).length>=b.maximumTraditionGroups)return 'LIMIT_REACHED';const error=pay(q.coins,q.power,q.group.power);if(error)return error;state.traditions[command.groupId]=q.level;world.interior.totals.traditions++;recordInterior(world,'tradition',id,command.groupId);
 }else if(command.type==='advanceNationalTradition'){
  if(!scenario.knowledge.national.some((n)=>n.countryId===id)||state.nationalTradition>=7)return 'LIMIT_REACHED';const error=pay(b.nationalCoins*(state.nationalTradition+1),b.nationalPower,'diplomacy');if(error)return error;state.nationalTradition++;world.interior.totals.traditions++;recordInterior(world,'tradition',id,id);
 }else if(command.type==='concedeRebellion'){
  const rebellion=world.interior.rebellions[command.rebellionId];if(!rebellion||rebellion.ended||rebellion.countryId!==id)return 'INVALID_COMMAND';closeRebellion(world,scenario,rebellion.id,true);
 }else return 'INVALID_COMMAND';
 refreshModifiers(world,scenario,id);return null;
}
