import type {AiContext,Candidate} from './context';
import {candidate,finances,order} from './context';
import {politicalQuote} from '../sim/systems/governance/model';
import type {PoliticalAction} from '../data/interiorSchema';

export function governanceCandidates(ctx:AiContext,id:string):Candidate[]{
 const {world,scenario}=ctx,s=world.interior.countries[id]!,c=world.countries[id]!,explanation=world.ai.countries[id]!,result:Candidate[]=[];
 explanation.politicalReason=s.politics.project?'politicsBusy':s.politics.cooldownUntil&&s.politics.cooldownUntil>world.date?'politicsCooldown':'politicsAiWaiting';
 if(s.politics.project||s.politics.cooldownUntil&&s.politics.cooldownUntil>world.date)return result;
 const reserve=finances(ctx,id).expenses*scenario.ai.reserveMonths,trade=c.government?.includes('republic')||s.politics.basis.trade>.2,restless=(ctx.owned.get(id)??[]).some(p=>world.provinces[p]!.unrest>20);
 const add=(action:PoliticalAction,benefit:number)=>{
  const q=politicalQuote(world,scenario,id,action);if(q.error||!q.definition){if(q.error==='INSUFFICIENT_FUNDS')explanation.politicalReason='politicsAiReserve';else if(q.error==='INSUFFICIENT_POWER')explanation.politicalReason='politicsAiPower';return;}
  if(c.treasury-q.definition.coins<reserve){explanation.politicalReason='politicsAiReserve';return;}
  if(q.opposition>65||c.stability<0){explanation.politicalReason='politicsAiRisk';return;}
  const command=action.kind==='reform'?order('politicalReform',{reformId:action.target}):action.kind==='government'?order('politicalGovernment',{government:action.target}):action.kind==='centralize'?order('centralize'):order('estatePrivilege',{group:action.target,grant:action.grant});
  result.push(candidate('political_'+(action.target||action.kind),'economy',action.target||id,command,[{key:'politicalBenefit',value:benefit},{key:'politicalOpposition',value:-q.opposition*.3},{key:'cost',value:-q.definition.power/15},{key:'politicalReserve',value:-q.definition.coins/Math.max(10000,c.treasury)*5}]));
 };
 for(const r of scenario.interior.politics.reforms){
  if(s.politics.enacted[r.axis])continue;
  let benefit=40;
  if(trade&&['trade-charters','open-markets','estate-council'].includes(r.id))benefit+=16;
  if(!trade&&['registers','civil-offices','service-duty'].includes(r.id))benefit+=16;
  if(s.politics.basis.supply<90&&r.id==='granaries')benefit+=22;
  if(restless&&['local-rights','granaries','estate-council'].includes(r.id))benefit+=12;
  add({kind:'reform',target:r.id,grant:false},benefit);
 }
 if(Object.keys(s.politics.enacted).length>=2&&s.centralization<scenario.interior.centralizationMaximum&&c.stability>=1)add({kind:'centralize',target:'',grant:false},trade?35:55);
 for(const f of scenario.interior.politics.forms)add({kind:'government',target:f.id,grant:false},(f.id==='council-republic')===Boolean(trade)?74:48);
 if(result.length)explanation.politicalReason='politicsAiConsider';
 else if(politicalSavings(ctx,id))explanation.politicalReason='politicsAiSaving';
 return result;
}

// Protect an attainable reform budget from repeated small optional purchases.
// This is a spending preference, never extra money, power or information.
export function politicalSavings(ctx:AiContext,id:string){
 const {world,scenario}=ctx,c=world.countries[id]!,s=world.interior.countries[id]!,value=finances(ctx,id);
 if(value.net<=0||c.stability<0||s.politics.project||s.politics.cooldownUntil&&s.politics.cooldownUntil>world.date||world.military.hostilities.some(pair=>pair.includes(id)))return null;
 const trade=c.government?.includes('republic')||s.politics.basis.trade>.2;
 const options:PoliticalAction[]=[...scenario.interior.politics.forms.filter(f=>(f.id==='council-republic')===Boolean(trade)).map(f=>({kind:'government' as const,target:f.id,grant:false})),...scenario.interior.politics.reforms.filter(r=>!s.politics.enacted[r.axis]).map(r=>({kind:'reform' as const,target:r.id,grant:false}))];
 for(const action of options){const q=politicalQuote(world,scenario,id,action);if(!q.definition||q.error&&!['INSUFFICIENT_FUNDS','INSUFFICIENT_POWER'].includes(q.error)||q.opposition>65)continue;return {coins:q.definition.coins,power:q.definition.power};}
 return null;
}
