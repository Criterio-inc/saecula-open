import type {World,Scenario} from '../../../data/worldSchema';
import {householdRoles} from '../../../data/populationSchema';
import {crew,availablePeople} from './people';
export function validPopulation(world:World,scenario:Scenario){
 const seen=new Map<string,number>(),expected=new Map<string,number>(),owners=new Map<string,string>();
 for(const f of Object.values(world.military.formations))for(const u of f.units){const people=crew(scenario.military,u.type,u.strength);if(people){expected.set(u.id,people);owners.set(u.id,f.owner);}}
 for(const [id,fort] of Object.entries(world.military.forts))if(fort.garrison){expected.set(`fort:${id}`,fort.garrison);owners.set(`fort:${id}`,world.military.controllers[id]??world.ownership[id]??'');}
 for(const [key,s] of Object.entries(world.demography.service)){
  if(!expected.has(key)||!key.startsWith('fort:')&&owners.get(key)!==s.owner||!world.countries[s.owner]&&!world.interior.rebellions[s.owner]||s.kind!==(key.startsWith('fort:')?'garrison':'unit'))return false;
  if(s.lots.reduce((n,l)=>n+l.people,0)!==expected.get(key))return false;
  const unique=new Set<string>();for(const l of s.lots){const identity=`${l.provinceId}:${l.role}`;if(!world.provinces[l.provinceId]?.households||unique.has(identity))return false;unique.add(identity);seen.set(identity,(seen.get(identity)??0)+l.people);}
 }
 if(Object.keys(world.demography.service).length!==expected.size)return false;
 for(const p of Object.values(world.provinces)){
  const h=p.households;if(!h){if(p.population!==null)return false;continue;}
  if(p.population===null||h.groups.length!==4||h.groups.some((g,i)=>g.role!==householdRoles[i])||h.groups.reduce((n,g)=>n+g.count,0)!==p.population)return false;
  for(const g of h.groups){if(g.source!==scenario.balance.population.source||g.inService>g.count||g.inService!==(seen.get(`${p.id}:${g.role}`)??0)||g.opening+g.born+g.exercise+g.movedIn-g.movedOut-g.died-g.lost!==g.count)return false;if(g.culture!==null&&!scenario.identity.cultures.some(c=>c.id===g.culture)||g.religion!==null&&!scenario.identity.religions.some(r=>r.id===g.religion)||(g.culture===null)!==(g.cultureOrigin==='unknown')||(g.religion===null)!==(g.religionOrigin==='unknown'))return false;}
  if(h.history.some(v=>v.date<world.startDate||v.date>world.date)||h.actions.some(v=>v.date<world.startDate||v.date>world.date))return false;
  if(h.project&&(h.project.owner!==world.ownership[p.id]||h.project.from===h.project.to||h.project.remaining>scenario.balance.population.trainingMonths))return false;
 }
 for(const c of Object.values(world.countries))if(c.manpower>availablePeople(world,c.id,scenario.balance))return false;
 return true;
}
