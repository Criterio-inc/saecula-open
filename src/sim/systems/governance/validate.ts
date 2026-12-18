import type {World,Scenario} from '../../../data/worldSchema';
import {estates} from '../../../data/interiorSchema';
import {influenceFor,politicalDefinition,monthAfter} from './model';

export function validGovernanceCatalog(scenario:Scenario){
 const b=scenario.interior,p=b.politics,governments=new Set(['feudal-monarchy','merchant-republic','noble-republic','theocracy','tribal','administrative-monarchy','council-republic']);
 if(estates.reduce((n,g)=>n+b.initialInfluence[g],0)<=0||new Set(p.reforms.map(r=>r.id)).size!==p.reforms.length||new Set(p.forms.map(f=>f.id)).size!==2)return false;
 if(p.forms.some(f=>f.from.some(g=>!governments.has(g))||!b.governmentEffects[f.id])||p.reforms.some(r=>r.governments.some(g=>!governments.has(g))))return false;
 for(const r of p.reforms)for(const [key,value] of Object.entries(r.effects))if(Math.abs(value)>(key==='acceptance'?10:key==='unrest'?.2:.3))return false;
 return ['administration','representation','economy','provision','recruitment','institutions'].every(axis=>p.reforms.filter(r=>r.axis===axis).length>=2);
}
export function validGovernance(world:World,scenario:Scenario){
 for(const [id,s] of Object.entries(world.interior.countries)){
  const p=s.politics,c=world.countries[id]!,expected=influenceFor(s,scenario);
  for(const g of estates)if(s.groups[g].influence!==expected[g])return false;
  if(p.basis.receipts>c.ledger.marketReceived)return false;
  if(p.basis.date<world.startDate||p.basis.date>world.date||p.governmentChanged&&(p.governmentChanged<world.startDate||p.governmentChanged>world.date))return false;
  const initial=scenario.rulers.governments.find(v=>v.countryId===id)?.government??null;
  if(p.governmentOrigin==='catalog'&&(!initial||c.government!==initial)||p.governmentOrigin==='unknown'&&(c.government!==null||initial!==null)||p.governmentOrigin==='gameplay'&&(!p.governmentChanged||!scenario.interior.politics.forms.some(f=>f.id===c.government)))return false;
  if(p.governmentOrigin!=='gameplay'&&p.governmentChanged!==null||p.governmentChanges>p.completed||p.backlashes>p.completed+p.cancelled+(p.project?1:0))return false;
  if(Object.keys(p.enacted).length>6||Object.entries(p.enacted).some(([axis,id])=>!scenario.interior.politics.reforms.some(r=>r.id===id&&r.axis===axis)))return false;
  if(p.cooldownUntil&&(p.cooldownUntil<world.startDate||!s.lastReform||p.cooldownUntil!==monthAfter(s.lastReform,scenario.interior.politics.cooldownMonths)))return false;
  if(p.project){const q=p.project,d=politicalDefinition(scenario,q.action);if(!d||q.started<world.startDate||q.started>world.date||q.totalMonths!==d.months||q.remainingMonths>q.totalMonths||q.coins!==d.coins||q.power!==d.power||q.action.kind==='centralize'&&(q.action.target!==''||s.centralization>=scenario.interior.centralizationMaximum)||q.action.kind==='privilege'&&s.groups[q.action.target as typeof estates[number]]?.privileged===q.action.grant||q.action.kind!=='privilege'&&q.action.grant)return false;}
 }
 return world.interior.totals.reforms===Object.values(world.interior.countries).reduce((n,s)=>n+s.politics.completed,0);
}
