import type {World,Scenario} from '../../../data/worldSchema';
import {estates,emptyModifiers,type Estate,type PoliticalAction,type InteriorCountry,type Modifiers} from '../../../data/interiorSchema';
import type {SimResponse} from '../../protocol';

export const clamp=(n:number,min=0,max=100)=>Math.max(min,Math.min(max,n));
export const monthAfter=(date:string,months:number)=>{const d=new Date(date+'T00:00:00Z');d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);return d.toISOString().slice(0,10);};
export function politicalBasis(world:World,id:string){
 let people=0,agriculture=0,craft=0,supplied=0;
 for(const [pid,p] of Object.entries(world.provinces))if(world.ownership[pid]===id&&p.households){
  for(const g of p.households.groups){const civilians=g.count-g.inService;people+=civilians;if(g.role==='agriculture')agriculture+=civilians;if(g.role==='craft')craft+=civilians;}
  supplied+=(p.population??0)*p.households.supply;
 }
 const population=Object.values(world.provinces).reduce((n,p)=>n+(world.ownership[p.id]===id?(p.population??0):0),0);
 const receipts=world.countries[id]?.ledger.marketReceived??0,previous=world.interior.countries[id]?.politics.basis.receipts??receipts;
 const trade=clamp((receipts-previous)/Math.max(5000,Object.values(world.ownership).filter(v=>v===id).length*5000),0,1);
 return {date:world.date,receipts,agriculture:people?agriculture/people:0,craft:people?craft/people:0,trade,supply:population?clamp(supplied/population):100};
}
export function influenceFor(state:InteriorCountry,scenario:Scenario){
 const b=scenario.interior,f=b.politics.influenceFactors,q=state.politics.basis;
 const weights={...b.initialInfluence};weights.rural+=q.agriculture*f.agriculture;weights.guilds+=q.craft*f.craft;weights.burghers+=q.trade*f.trade;weights.administrators+=state.centralization*f.administration;
 for(const g of estates)weights[g]+=state.groups[g].privileged?b.privilegeInfluence:0;
 const total=estates.reduce((n,g)=>n+weights[g],0),result=Object.fromEntries(estates.map(g=>[g,Math.floor(weights[g]/Math.max(1,total)*10000)])) as Record<Estate,number>;
 let left=10000-estates.reduce((n,g)=>n+result[g],0);
 const sorted=[...estates].sort((a,b)=>(weights[b]/Math.max(1,total)*10000-result[b])-(weights[a]/Math.max(1,total)*10000-result[a])||a.localeCompare(b));
 for(let i=0;left>0;i++,left--)result[sorted[i%sorted.length]!]!++;
 for(const g of estates)result[g]/=100;
 return result;
}
export function syncInfluence(state:InteriorCountry,scenario:Scenario){const q=influenceFor(state,scenario);for(const g of estates)state.groups[g].influence=q[g];}
export function politicalEffects(state:InteriorCountry,scenario:Scenario){
 const result=emptyModifiers();for(const id of Object.values(state.politics.enacted)){const r=scenario.interior.politics.reforms.find(r=>r.id===id);if(r)for(const [key,value] of Object.entries(r.effects))result[key as keyof typeof result]+=value;}
 return result;
}
export function loyaltyTarget(world:World,scenario:Scenario,id:string,group:Estate){
 const s=world.interior.countries[id]!,c=world.countries[id]!,b=scenario.interior,q=s.politics.basis;
 const reasons=[{key:'politicsNeutral',value:b.loyaltyEquilibrium},{key:'privilege',value:s.groups[group].privileged?b.privilegedEquilibriumBonus:0},{key:'centralize',value:-s.centralization*b.centralizationLoyaltyFactor}];
 const economic=group==='rural'?(q.supply-100)*.3+(c.taxRate==='high'?-8:c.taxRate==='low'?5:0):group==='guilds'?(q.supply-100)*.15:group==='burghers'?q.trade*8:group==='administrators'?s.centralization*4:0;
 reasons.push({key:'politicsEconomicBasis',value:economic});
 const reforms=Object.values(s.politics.enacted).reduce((n,r)=>n+(b.politics.reforms.find(v=>v.id===r)?.loyalty[group]??0)*.25,0);
 reasons.push({key:'politicsEnactedBasis',value:reforms});return {target:clamp(reasons.reduce((n,r)=>n+r.value,0)),reasons};
}
export function politicalDefinition(scenario:Scenario,action:PoliticalAction){
 const b=scenario.interior,zero=Object.fromEntries(estates.map(g=>[g,0])) as Record<Estate,number>;
 if(action.kind==='reform')return b.politics.reforms.find(r=>r.id===action.target)??null;
 if(action.kind==='government'){const f=b.politics.forms.find(f=>f.id===action.target);return f?{...f,effects:b.governmentEffects[f.id]??{}}:null;}
 if(action.kind==='centralize')return {nameKey:'centralize',descriptionKey:'centralizationEffect',coins:b.centralizationCoins,power:b.centralizationPower,months:b.politics.centralizeMonths,effects:b.centralizationEffects,loyalty:b.reformLoyalty};
 if(!estates.includes(action.target as Estate))return null;
 const group=action.target as Estate;return {nameKey:action.grant?'grantPrivilege':'revokePrivilege',descriptionKey:`privilege_${group}`,coins:0,power:b.privilegePower,months:b.politics.privilegeMonths,effects:Object.fromEntries(Object.entries(b.privilegeEffects[group]).map(([k,v])=>[k,v*(action.grant?1:-1)])),loyalty:{...zero,[group]:action.grant?b.privilegeLoyalty:-b.privilegeRevokeLoyalty}};
}
export function oppositionFor(state:InteriorCountry,loyalty:Record<Estate,number>){return clamp(estates.reduce((n,g)=>n+(loyalty[g]<0?state.groups[g].influence*(Math.min(30,-loyalty[g])/15)*(.5+(100-state.groups[g].loyalty)/100):0),0));}
export function projectPaused(world:World,id:string){
 const own=Object.keys(world.ownership).filter(p=>world.ownership[p]===id),c=world.countries[id];
 return !own.length?'politicsNoTerritory':c?.bankruptMonths?'politicsBankrupt':own.filter(p=>world.military.controllers[p]===id).length<own.length/2?'politicsOccupation':null;
}
export function personalUnion(world:World,scenario:Scenario,id:string){const c=world.countries[id],union=scenario.countries.find(v=>v.id===id)?.union;return Boolean(union&&c?.rulerId&&scenario.countries.some(v=>v.id!==id&&v.union===union&&world.countries[v.id]?.rulerId===c.rulerId));}
export function politicalQuote(world:World,scenario:Scenario,id:string,action:PoliticalAction){
 const s=world.interior.countries[id],c=world.countries[id],definition=politicalDefinition(scenario,action);
 let reason:string|null=null,error:Extract<SimResponse,{type:'error'}>['code']|null=null;
 const reject=(why:string,code:NonNullable<typeof error>='LIMIT_REACHED')=>{if(!reason){reason=why;error=code;}};
 if(!s||!c)reject('error_NO_PLAYER','NO_PLAYER');
 else if(!definition)reject('error_INVALID_COMMAND','INVALID_COMMAND');
 else {
  if(world.military.exercise)reject('politicsExercise');
  const paused=projectPaused(world,id);if(paused)reject(paused);
  if(s.politics.project)reject('politicsBusy');
  if(s.politics.cooldownUntil&&world.date<s.politics.cooldownUntil)reject('politicsCooldown');
  if(action.kind==='reform'){
   const r=scenario.interior.politics.reforms.find(r=>r.id===action.target)!;
   if(s.politics.enacted[r.axis]===r.id)reject('politicsAlreadyEnacted');
   if(r.governments.length&&!r.governments.includes(c.government??''))reject('politicsGovernmentRequired');
  }
  if(action.kind==='centralize'&&(s.centralization>=scenario.interior.centralizationMaximum||c.republicanTradition!==null&&c.republicanTradition<scenario.balance.civic.traditionReformCost))reject('politicsAuthorityRequired');
  if(action.kind==='privilege'&&s.groups[action.target as Estate]?.privileged===action.grant)reject('politicsAlreadyEnacted');
  if(action.kind==='government'){
   const f=scenario.interior.politics.forms.find(f=>f.id===action.target)!;
   if(c.government===f.id)reject('politicsAlreadyEnacted');
   else if(!f.from.includes(c.government??''))reject('politicsGovernmentRequired');
   if(Object.keys(s.politics.enacted).length<2)reject('politicsTwoReforms');
   if(s.centralization<f.centralization||f.representation&&!s.politics.enacted.representation)reject('politicsAuthorityRequired');
   if(c.stability<1)reject('politicsStabilityRequired');
   if(world.diplomacy.subjects[id]||personalUnion(world,scenario,id))reject('politicsIndependentRequired');
   if(Object.values(world.diplomacy.wars).some(w=>!w.ended&&(w.attackers.includes(id)||w.defenders.includes(id))))reject('politicsPeaceRequired');
  }
  if(c.treasury<definition.coins)reject('error_INSUFFICIENT_FUNDS','INSUFFICIENT_FUNDS');
  if(c.power.administration<definition.power)reject('error_INSUFFICIENT_POWER','INSUFFICIENT_POWER');
 }
 const opposition=s&&definition?oppositionFor(s,definition.loyalty):0;
 const marriageCount=action.kind==='government'&&action.target==='council-republic'?world.diplomacy.treaties.filter(t=>t.type==='marriage'&&(t.a===id||t.b===id)).length:0;
 const oldEffects=action.kind==='reform'&&s?scenario.interior.politics.reforms.find(r=>r.id===s.politics.enacted[scenario.interior.politics.reforms.find(v=>v.id===action.target)?.axis??''])?.effects:action.kind==='government'&&c?.government?scenario.interior.governmentEffects[c.government]:null;
 const effects:Partial<Modifiers>={...definition?.effects};for(const [key,value] of Object.entries(oldEffects??{}))effects[key as keyof typeof effects]=(effects[key as keyof typeof effects]??0)-value;
 return {definition,reason,error,opposition,tradition:action.kind==='centralize'&&c&&c.republicanTradition!==null?scenario.balance.civic.traditionReformCost:0,risk:opposition/100*scenario.interior.politics.backlashFactor,marriageCount,effects};
}
