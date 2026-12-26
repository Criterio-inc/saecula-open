import {politicalEffects,syncInfluence} from '../governance/model';
import {estates} from '../../../data/interiorSchema';
import {republicanPressure} from '../civic';
import type {World,Scenario} from '../../../data/worldSchema';
import {emptyModifiers,type Modifiers} from '../../../data/interiorSchema';

export function realmDevelopment(world:World,id:string){let total=0;for(const p in world.ownership)if(world.ownership[p]===id){const d=world.provinces[p]?.development;if(d)total+=d.tax+d.production+d.manpower;}return total;}
export function modifiersFor(world:World,id:string):Modifiers {return world.countries[id]?.modifiers??world.countries[world.interior.rebellions[id]?.countryId??'']?.modifiers??emptyModifiers();}
export function calculateModifiers(world:World,scenario:Scenario,id:string):Modifiers {
 const m=emptyModifiers(),c=world.interior.countries[id];if(!c)return m;
 const government=world.countries[id]?.government,b=scenario.interior;
 const add=(effects:Partial<Modifiers>,factor=1)=>{for(const [key,value] of Object.entries(effects))m[key as keyof Modifiers]+=value*factor;};
 add(politicalEffects(c,scenario));if(government)add(b.governmentEffects[government]);add(b.centralizationEffects,c.centralization);
 for(const group of estates)if(c.groups[group].privileged)add(b.privilegeEffects[group]);
 for(const track of scenario.knowledge.tracks)for(const level of track.levels)if(level.level<=c.technology[track.id])m[level.effect]+=level.amount;
 for(const group of scenario.knowledge.traditions)for(const step of group.steps)if(step.level<=(c.traditions[group.id]??0))m[step.effect]+=step.amount;
 for(const step of scenario.knowledge.national.find((n)=>n.countryId===id)?.steps??[])if(step.level<=c.nationalTradition)m[step.effect]+=step.amount;
 for(const active of world.events.active)if(active.countryId===id&&active.expires>world.date){const effect=scenario.events.events.find((e)=>e.id===active.eventId)?.options.find((o)=>o.id===active.optionId)?.effects[active.effectIndex];if(effect?.kind==='modifier')m[effect.modifier]+=effect.amount;}
 for(const decree of world.court.decrees[id]??[])if(decree.expires>world.date)add(scenario.rulers.court?.decrees.find((d)=>d.id===decree.id)?.effects??{});
 return m;
}
export function refreshModifiers(world:World,scenario:Scenario,id:string){syncInfluence(world.interior.countries[id]!,scenario);world.countries[id]!.modifiers=calculateModifiers(world,scenario,id);world.military.technology[id]=world.interior.countries[id]!.technology.military;world.interior.revision++;world.economyRevision++;}
export function crisisGroups(world:World,scenario:Scenario,id:string){return estates.filter((g)=>{const item=world.interior.countries[id]!.groups[g];return item.influence>=scenario.interior.crisisInfluence&&item.loyalty<scenario.interior.crisisLoyalty;}).sort((a,b)=>{const groups=world.interior.countries[id]!.groups;return groups[b].influence*(100-groups[b].loyalty)-groups[a].influence*(100-groups[a].loyalty)||a.localeCompare(b);});}
export function unrestBreakdown(world:World,scenario:Scenario,provinceId:string){
 const owner=world.ownership[provinceId],c=owner?world.countries[owner]:null,state=owner?world.interior.countries[owner]:null,p=world.interior.provinces[provinceId],b=scenario.interior;
 if(!c||!state||!p)return {total:0,reasons:[] as {key:string;value:number}[]};
 const religion=Boolean(p.religion&&state.faith&&p.religion!==state.faith),culture=Boolean(p.culture&&state.primaryCulture&&p.culture!==state.primaryCulture&&!state.acceptedCultures.includes(p.culture));
 const reasons=[{key:'unrestPopulation',value:(1-(world.provinces[provinceId]?.households?.supply??100)/100)*scenario.balance.population.unrestMaximum},{key:'unrestRepublic',value:republicanPressure(c)*scenario.balance.civic.traditionUnrest},{key:'unrestTax',value:scenario.balance.taxUnrestPerMonth[c.taxRate]},{key:'unrestStability',value:-c.stability*b.unrestStability},{key:'unrestExhaustion',value:(world.diplomacy.exhaustion[c.id]??0)*b.unrestExhaustion},{key:'unrestReligion',value:religion?b.unrestReligion*(2-state.tolerance):0},{key:'unrestCulture',value:culture?b.unrestCulture:0},{key:'unrestCrisis',value:crisisGroups(world,scenario,c.id).length*b.unrestCrisis},{key:'unrestCentralization',value:state.centralization*b.unrestCentralization},{key:'unrestCalm',value:-b.unrestDecay-c.modifiers.unrest}];
 return {total:reasons.reduce((n,r)=>n+r.value,0),reasons};
}
export function researchQuote(world:World,scenario:Scenario,id:string,track:'administration'|'diplomacy'|'military'){
 const state=world.interior.countries[id]!,c=world.countries[id]!,b=scenario.interior,level=state.technology[track]+1,item=scenario.knowledge.tracks.find((t)=>t.id===track)?.levels.find((l)=>l.level===level);
 const year=Number(world.date.slice(0,4)),ahead=item?Math.max(0,item.year-year):0,contacts=new Set(world.diplomacy.treaties.filter((t)=>['alliance','access','tribute','marriage'].includes(t.type)&&(t.a===id||t.b===id)).map((t)=>t.a===id?t.b:t.a)).size;
 const wealth=Math.min(b.techWealthDiscount,c.treasury/Math.max(1,realmDevelopment(world,id)*10000)*b.techWealthDiscount),contact=Math.min(b.techContactMaximum,contacts)*b.techContactDiscount,stability=-c.stability*b.techStabilityFactor,tradition=-Math.min(.35,c.modifiers.research);
 const factor=Math.max(.5,1+ahead*b.techAheadFactor+stability-wealth-contact+tradition),power=Math.ceil((b.techBasePower+level*b.techPowerPerLevel)*factor),coins=b.techBaseCoins+level*b.techCoinsPerLevel;
 return {level,item,ahead,contacts,power,coins,factor,reasons:[{key:'researchAhead',value:ahead*b.techAheadFactor},{key:'researchStability',value:stability},{key:'researchWealth',value:-wealth},{key:'researchContacts',value:-contact},{key:'researchTraditions',value:tradition}]};
}
export function traditionQuote(world:World,scenario:Scenario,id:string,groupId:string){const state=world.interior.countries[id]!,group=scenario.knowledge.traditions.find((g)=>g.id===groupId),level=(state.traditions[groupId]??0)+1;return {group,level,item:group?.steps.find((s)=>s.level===level),power:scenario.interior.traditionPower+(level-1)*scenario.interior.traditionPowerStep,coins:scenario.interior.traditionCoins*level};}
export function missionQuote(world:World,scenario:Scenario,id:string){return {coins:scenario.interior.missionCoins,power:scenario.interior.missionPower,months:scenario.interior.missionMonths/(1+world.countries[id]!.modifiers.conversion)};}
export function reformReady(world:World,_scenario:Scenario,id:string){const s=world.interior.countries[id]!.politics;return !s.project&&(!s.cooldownUntil||s.cooldownUntil<=world.date);}
export function placateCost(world:World,scenario:Scenario,id:string){return scenario.interior.placateCoins+realmDevelopment(world,id)*scenario.interior.placatePerDevelopment;}
export function activeRebellions(world:World,id?:string){return Object.values(world.interior.rebellions).filter((r)=>!r.ended&&(!id||r.countryId===id));}
export function actorExists(world:World,id:string){return Boolean(world.countries[id]||world.interior.rebellions[id]);}
export function recordInterior(world:World,kind:World['interior']['history'][number]['kind'],countryId:string,target:string|null=null){world.interior.history.push({date:world.date,kind,countryId,target});world.interior.history=world.interior.history.slice(-150);world.interior.revision++;}
