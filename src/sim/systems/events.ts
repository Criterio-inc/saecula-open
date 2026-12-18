import type {World,Scenario} from '../../data/worldSchema';
import type {AtlasMap} from '../../data/mapSchema';
import type {EventDefinition,EventInstance,EventOption,EventEffect} from '../../data/eventSchema';
import type {SeededRandom} from '../random';
import {afterDays,daysBetween} from './diplomacy/rules';
import {refreshModifiers} from './interior/rules';
import {economyBreakdown} from './economy';

const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export function pendingPlayerEvent(world:World){if(world.military.exercise)return undefined;return world.events.pending.find((e)=>e.countryId===world.playerId&&!world.ai.spectator);}
function countryContext(world:World,id:string,map?:AtlasMap){
 const provinces=Object.values(world.provinces).filter((p)=>world.ownership[p.id]===id&&world.military.controllers[p.id]===id&&p.development).sort((a,b)=>b.unrest-a.unrest||a.id.localeCompare(b.id));
 return {provinces,development:provinces.reduce((n,p)=>n+Object.values(p.development!).reduce((a,b)=>a+b,0),0),coast:new Set(map?.provinces.filter((p)=>p.coast).map((p)=>p.id)??[]),war:Object.values(world.diplomacy.wars).some((w)=>!w.ended&&(w.attackers.includes(id)||w.defenders.includes(id)))};
}
function eventTarget(world:World,id:string,event:EventDefinition,ctx:ReturnType<typeof countryContext>){
 const c=event.conditions,state=world.events.countries[id]!,realm=world.interior.countries[id]!,year=Number(world.date.slice(0,4));
 if(year<c.yearMin||year>c.yearMax||c.war==='war'&&!ctx.war||c.war==='peace'&&ctx.war||c.flags.some((f)=>!state.flags[f])||c.absentFlags.some((f)=>state.flags[f])||c.faith&&realm.faith!==c.faith||c.government&&world.countries[id]?.government!==c.government||c.minTechnology!==undefined&&Math.max(...Object.values(realm.technology))<c.minTechnology||c.minDevelopment!==undefined&&ctx.development<c.minDevelopment)return null;
 return ctx.provinces.find((p)=>(!c.good||p.tradeGood===c.good)&&(!c.coastal||ctx.coast.has(p.id))&&(c.minUnrest===undefined||p.unrest>=c.minUnrest))?.id??null;
}
export function eligibleEvents(world:World,scenario:Scenario,id:string,map?:AtlasMap){
 const state=world.events.countries[id];if(!state||world.events.pending.some((p)=>p.countryId===id)||state.lastEvent&&daysBetween(state.lastEvent,world.date)<scenario.events.balance.countryCooldownDays)return [];
 const ctx=countryContext(world,id,map);
 return scenario.events.events.flatMap((event)=>{const seen=state.seen[event.id];if(seen&&(event.once||daysBetween(seen,world.date)<event.cooldownDays))return [];const provinceId=eventTarget(world,id,event,ctx);return provinceId?[{event,provinceId}]:[];});
}
export interface EventChange {effect:EventEffect;amount:number}
export function eventChoiceQuote(world:World,scenario:Scenario,instance:EventInstance,option:EventOption){
 const c=world.countries[instance.countryId],state=world.interior.countries[instance.countryId],p=instance.provinceId&&world.ownership[instance.provinceId]===instance.countryId?world.provinces[instance.provinceId]:undefined;
 let error:'INSUFFICIENT_FUNDS'|'INSUFFICIENT_POWER'|'OPTION_UNAVAILABLE'|null=null;
 if(!c||!state)return {error:'OPTION_UNAVAILABLE' as const,changes:[] as EventChange[]};
 if(c.treasury<option.cost.coins)error='INSUFFICIENT_FUNDS';else if(Object.entries(option.cost.power).some(([k,n])=>c.power[k as keyof typeof c.power]<n))error='INSUFFICIENT_POWER';
 const values={money:c.treasury-option.cost.coins,stability:c.stability,prestige:c.prestige,legitimacy:c.legitimacy,unrest:p?.unrest??0,autonomy:p?.autonomy??0,tolerance:state.tolerance},powers={...c.power},loyalty=Object.fromEntries(Object.entries(state.groups).map(([k,v])=>[k,v.loyalty]));
 for(const k of ['administration','diplomacy','military'] as const)powers[k]-=option.cost.power[k];
 const changes:EventChange[]=[];
 for(const effect of option.effects){let amount=0;
  if(effect.kind==='modifier')amount=effect.amount;
  else if(effect.kind==='faith'){if(state.faith===effect.religion||state.mission||!scenario.identity.religions.some((r)=>r.id===effect.religion&&r.availableYear<=Number(world.date.slice(0,4))))error='OPTION_UNAVAILABLE';}
  else if(effect.kind==='power'){amount=clamp(powers[effect.track]+effect.amount,0,scenario.balance.powerCap)-powers[effect.track];powers[effect.track]+=amount;}
  else if(effect.kind==='loyalty'){amount=clamp(loyalty[effect.group]!+effect.amount,0,100)-loyalty[effect.group]!;loyalty[effect.group]!+=amount;}
  else if(effect.kind!=='flag'){
   const min=effect.kind==='stability'?-3:effect.kind==='prestige'?-100:effect.kind==='tolerance'?-2:0,max=effect.kind==='money'?Number.MAX_SAFE_INTEGER:effect.kind==='stability'?3:effect.kind==='tolerance'?2:effect.kind==='autonomy'?90:100;
   amount=(effect.kind==='unrest'||effect.kind==='autonomy')&&!p?0:clamp(values[effect.kind]+effect.amount,min,max)-values[effect.kind];values[effect.kind]+=amount;
  }
  changes.push({effect,amount});
 }
 return {error,changes};
}
export function eventUtility(world:World,scenario:Scenario,instance:EventInstance,option:EventOption){
 const q=eventChoiceQuote(world,scenario,instance,option);if(q.error)return {available:false,score:0,reasons:[]};
 const c=world.countries[instance.countryId]!,s=world.interior.countries[instance.countryId]!,finance=economyBreakdown(world,c.id,scenario.balance,scenario.military),war=Object.values(world.diplomacy.wars).some((w)=>!w.ended&&(w.attackers.includes(c.id)||w.defenders.includes(c.id)));
 const costScore=-option.cost.coins/1000,reserveScore=-Math.max(0,finance.expenses*4-(c.treasury-option.cost.coins))/1000;let powerScore=0,score=0;
 for(const track of ['administration','diplomacy','military'] as const)powerScore-=option.cost.power[track]*(c.power[track]>scenario.balance.powerCap*.8?.03:.10);
 for(const {effect,amount} of q.changes){
  if(effect.kind==='modifier')score+=amount*(effect.modifier==='acceptance'?1:effect.modifier==='combat'||effect.modifier==='naval'?(war?120:40):effect.modifier==='research'?110:80)*Math.min(2,effect.days/1825);
  else if(effect.kind==='money')score+=amount/500;
  else if(effect.kind==='power')score+=amount*(c.power[effect.track]>scenario.balance.powerCap*.8?.04:.25);
  else if(effect.kind==='unrest')score-=amount*.6;
  else if(effect.kind==='autonomy')score-=amount*.5;
  else if(effect.kind==='loyalty')score+=amount*(s.groups[effect.group].loyalty<35?.7:.2);
  else if(effect.kind==='stability')score+=amount*8;
  else if(effect.kind==='prestige')score+=amount*.6;
  else if(effect.kind==='legitimacy')score+=amount*.3;
  else if(effect.kind==='tolerance')score+=amount*(Boolean(s.faith)&&Object.entries(world.interior.provinces).some(([id,p])=>world.ownership[id]===c.id&&p.religion&&p.religion!==s.faith)?3:.5);
  else if(effect.kind==='flag')score+=['printing','navigation','reform-debate','vernacular'].includes(effect.flag)?2:0;
  else if(effect.kind==='faith')score+=s.technology.administration>=6&&s.groups.clergy.loyalty<55?20:2;
 }
 const reasons=[{key:'eventAiCoins' as const,value:costScore||0},{key:'eventAiReserve' as const,value:reserveScore||0},{key:'eventAiPower' as const,value:powerScore||0},{key:'eventAiEffects' as const,value:score||0}];
 return {available:true,score:Math.round((score+costScore+reserveScore+powerScore)*100)/100||0,reasons};
}
export function chooseEvent(world:World,scenario:Scenario,actor:string,instanceId:number,optionId:string,ai=false){
 if(world.military.exercise)return 'OPTION_UNAVAILABLE' as const;
 const instance=world.events.pending.find((p)=>p.id===instanceId&&p.countryId===actor),event=scenario.events.events.find((e)=>e.id===instance?.eventId),option=event?.options.find((o)=>o.id===optionId);
 if(!instance||!event||!option)return 'INVALID_EVENT' as const;
 const quote=eventChoiceQuote(world,scenario,instance,option);if(quote.error)return quote.error;
 const alternatives=event.options.map((o)=>({optionId:o.id,...eventUtility(world,scenario,instance,o)})),c=world.countries[actor]!,s=world.interior.countries[actor]!,p=instance.provinceId&&world.ownership[instance.provinceId]===actor?world.provinces[instance.provinceId]:null;
 c.treasury-=option.cost.coins;c.ledger.eventPaid+=option.cost.coins;
 for(const track of ['administration','diplomacy','military'] as const){c.power[track]-=option.cost.power[track];c.powerLedger.spent[track]+=option.cost.power[track];}
 for(const [index,{effect,amount}] of quote.changes.entries()){
  if(effect.kind==='money'){c.treasury+=amount;if(amount>=0)c.ledger.eventReceived+=amount;else c.ledger.eventPaid-=amount;}
  else if(effect.kind==='power'){c.power[effect.track]+=amount;if(effect.amount>=0){c.powerLedger.earned[effect.track]+=effect.amount;c.powerLedger.overflow[effect.track]+=effect.amount-amount;}else c.powerLedger.spent[effect.track]-=amount;}
  else if(effect.kind==='modifier')world.events.active.push({id:world.events.nextId++,instanceId,countryId:actor,eventId:event.id,optionId:option.id,effectIndex:index,started:world.date,expires:afterDays(world.date,effect.days)});
  else if(effect.kind==='flag')world.events.countries[actor]!.flags[effect.flag]=world.date;
  else if(effect.kind==='faith'){s.faith=effect.religion;s.faithOrigin='gameplay';}
  else if(effect.kind==='loyalty')s.groups[effect.group].loyalty+=amount;
  else if(effect.kind==='unrest'||effect.kind==='autonomy'){if(p)p[effect.kind]+=amount;}
  else if(effect.kind==='tolerance')s.tolerance+=amount;
  else c[effect.kind]+=amount;
 }
 world.events.pending=world.events.pending.filter((p)=>p.id!==instanceId);world.events.history.push({instanceId:instance.id,countryId:actor,eventId:event.id,provinceId:instance.provinceId,created:instance.created,optionId:option.id,date:world.date,ai,score:alternatives.find((a)=>a.optionId===option.id)?.score??0,alternatives});
 // History stores stable references, never copied prose or a second rule model.
 world.events.history=world.events.history.slice(-scenario.events.balance.historyLimit);world.events.totals.chosen++;if(ai)world.events.totals.aiChoices++;world.events.revision++;refreshModifiers(world,scenario,actor);return null;
}
export function expireEvents(world:World,scenario:Scenario){
 const expired=world.events.active.filter((e)=>e.expires<=world.date);if(!expired.length)return;
 world.events.active=world.events.active.filter((e)=>e.expires>world.date);for(const id of new Set(expired.map((e)=>e.countryId)))refreshModifiers(world,scenario,id);world.events.revision++;
}
export function reconcileEventOwnership(world:World){
 const owned=new Set(Object.values(world.ownership));
 for(const instance of [...world.events.pending])if(!owned.has(instance.countryId)){
  world.events.pending=world.events.pending.filter((e)=>e.id!==instance.id);world.events.totals.lapsed++;world.events.revision++;
 }else if(instance.provinceId&&world.ownership[instance.provinceId]!==instance.countryId)instance.provinceId=null;
}
export function eventsDay(world:World,scenario:Scenario,random:SeededRandom,map?:AtlasMap){
 if(world.military.exercise)return;
 reconcileEventOwnership(world);const owned=new Set(Object.values(world.ownership));
 if(world.date.endsWith('-01'))for(const id of [...owned].filter((id):id is string=>Boolean(id)).sort()){
  if(id!==world.playerId&&!world.ai.enabled)continue;
  const eligible=eligibleEvents(world,scenario,id,map);if(!eligible.length||random.next()>=scenario.events.balance.monthlyChance)continue;
  let roll=random.next()*eligible.reduce((n,e)=>n+e.event.weight,0),selected=eligible.at(-1)!;for(const candidate of eligible){roll-=candidate.event.weight;if(roll<0){selected=candidate;break;}}
  const instance={id:world.events.nextId++,eventId:selected.event.id,countryId:id,provinceId:selected.provinceId,created:world.date};world.events.pending.push(instance);const state=world.events.countries[id]!;state.lastEvent=world.date;state.seen[selected.event.id]=world.date;world.events.totals.drawn++;world.events.revision++;
  if(id===world.playerId&&!world.ai.spectator)world.paused=true;
 }
 if(world.ai.enabled)for(const instance of [...world.events.pending])if(instance.countryId!==world.playerId||world.ai.spectator){
  const event=scenario.events.events.find((e)=>e.id===instance.eventId)!;const best=event.options.map((option)=>({option,...eventUtility(world,scenario,instance,option)})).filter((o)=>o.available).sort((a,b)=>b.score-a.score||a.option.id.localeCompare(b.option.id))[0];
  if(best)chooseEvent(world,scenario,instance.countryId,instance.id,best.option.id,true);
 }
}
