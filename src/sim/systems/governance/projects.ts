import type {World,Scenario} from '../../../data/worldSchema';
import {estates,type Estate,type PoliticalAction} from '../../../data/interiorSchema';
import type {SeededRandom} from '../../random';
import {refreshModifiers,recordInterior} from '../interior/rules';
import {clamp,politicalQuote,politicalDefinition,politicalBasis,projectPaused,monthAfter,syncInfluence,personalUnion} from './model';

export function beginPoliticalProject(world:World,scenario:Scenario,id:string,action:PoliticalAction){
 const q=politicalQuote(world,scenario,id,action);if(q.error)return q.error;
 const c=world.countries[id]!,s=world.interior.countries[id]!,d=q.definition!;
 c.treasury-=d.coins;c.ledger.interior+=d.coins;c.power.administration-=d.power;c.powerLedger.spent.administration+=d.power;
 if(q.tradition&&c.republicanTradition!==null)c.republicanTradition-=q.tradition;
 s.politics.project={action:{...action},started:world.date,remainingMonths:d.months,totalMonths:d.months,coins:d.coins,power:d.power,backlash:false};
 recordInterior(world,'projectStarted',id,action.target||action.kind);world.economyRevision++;return null;
}
export function cancelPoliticalProject(world:World,id:string){const s=world.interior.countries[id]!;if(!s.politics.project)return 'LIMIT_REACHED' as const;const p=s.politics.project;s.politics.project=null;s.politics.cancelled++;recordInterior(world,'projectCancelled',id,p.action.target||p.action.kind);return null;}
function complete(world:World,scenario:Scenario,id:string){
 const c=world.countries[id]!,s=world.interior.countries[id]!,p=s.politics.project!,a=p.action,d=politicalDefinition(scenario,a)!;
 if(a.kind==='reform'){const r=scenario.interior.politics.reforms.find(r=>r.id===a.target)!;s.politics.enacted[r.axis]=r.id;}
 else if(a.kind==='centralize'){s.centralization++;}
 else if(a.kind==='privilege')s.groups[a.target as Estate].privileged=a.grant;
 else {
  const form=scenario.interior.politics.forms.find(f=>f.id===a.target)!;
  const wasMonarchy=c.government==='feudal-monarchy'||c.government==='administrative-monarchy';
  c.government=form.id;s.politics.governmentOrigin='gameplay';s.politics.governmentChanged=world.date;s.politics.governmentChanges++;
  if(form.id==='council-republic'){
   if(c.republicanTradition===null)c.republicanTradition=50;
   c.rulerId=null;c.regentId=null;c.heirId=null;
   world.diplomacy.treaties=world.diplomacy.treaties.filter(t=>t.type!=='marriage'||t.a!==id&&t.b!==id);
   // A pending mission must not create an incompatible marriage later.
   world.diplomacy.missions=world.diplomacy.missions.filter(m=>m.action!=='marriage'||m.actor!==id&&m.target!==id);
  }else {c.republicanTradition=null;if(!wasMonarchy){c.rulerId=null;c.regentId=null;c.heirId=null;}}
  recordInterior(world,'government',id,a.target);
 }
 for(const g of estates)s.groups[g].loyalty=clamp(s.groups[g].loyalty+d.loyalty[g]);
 s.politics.project=null;s.politics.completed++;s.politics.cooldownUntil=monthAfter(world.date,scenario.interior.politics.cooldownMonths);s.lastReform=world.date;
 world.interior.totals.reforms++;recordInterior(world,'projectCompleted',id,a.target||a.kind);refreshModifiers(world,scenario,id);
}
export function governanceMonth(world:World,scenario:Scenario,random:SeededRandom){
 if(world.military.exercise)return;
 // Capture all economic bases before any country's political outcome is applied.
 const ids=Object.keys(world.countries).sort(),bases=new Map(ids.map(id=>[id,politicalBasis(world,id)]));
 for(const id of ids){
  const s=world.interior.countries[id]!,c=world.countries[id]!;s.politics.basis=bases.get(id)!;syncInfluence(s,scenario);
  const p=s.politics.project;if(!p)continue;
  const paused=projectPaused(world,id);if(paused==='politicsNoTerritory'){cancelPoliticalProject(world,id);continue;}if(paused)continue;
  const q=politicalQuote(world,scenario,id,p.action);
  // Changes in government or sovereignty invalidate a proposed government switch.
  if(p.action.kind==='government'&&(world.diplomacy.subjects[id]||personalUnion(world,scenario,id))){cancelPoliticalProject(world,id);continue;}
  if(!p.backlash&&q.definition&&random.next()<q.risk){
   p.backlash=true;s.politics.backlashes++;c.stability=Math.max(-3,c.stability-1);
   for(const g of estates)if(q.definition.loyalty[g]<0)s.groups[g].loyalty=clamp(s.groups[g].loyalty-scenario.interior.politics.backlashLoyalty);
   for(const province of Object.values(world.provinces))if(world.ownership[province.id]===id)province.unrest=clamp(province.unrest+scenario.interior.politics.backlashUnrest);
   recordInterior(world,'backlash',id,p.action.target||p.action.kind);
  }
  p.remainingMonths--;if(!p.remainingMonths)complete(world,scenario,id);
 }
}
