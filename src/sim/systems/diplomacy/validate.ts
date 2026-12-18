import type {World,Scenario} from '../../../data/worldSchema';
import type {MilitaryTopology} from '../military/topology';
import {daysBetween,pairKey,syncHostilities,wouldCycle,activeWars} from './rules';
export function validDiplomacy(world:World,scenario:Scenario,topology:MilitaryTopology){
 const d=world.diplomacy,country=(id:string)=>Boolean(world.countries[id]),date=(value:string)=>value>=world.startDate&&value<=world.date,ids=new Set<string>();
 const exact=(a:object,b:object)=>Object.keys(a).sort().join('|')===Object.keys(b).sort().join('|');
 if(!exact(d.reputation,world.countries)||!exact(d.exhaustion,world.countries)||!exact(d.rivals,world.countries)||!exact(d.homelands,world.provinces))return false;
 if(Object.entries(d.homelands).some(([id,owner])=>owner!==topology.provinces.get(id)?.owner))return false;
 for(const key of Object.keys(d.relations)){const parts=key.split('|');if(parts.length!==2||!parts.every(country)||parts[0]===parts[1]||key!==pairKey(parts[0]!,parts[1]!))return false;}
 for(const [id,rival] of Object.entries(d.rivals))if(rival&&(!country(rival)||id===rival))return false;
 for(const [subject,overlord] of Object.entries(d.subjects))if(!country(subject)||!country(overlord)||wouldCycle(world,subject,overlord))return false;
 const treatyKeys=new Set<string>();for(const t of d.treaties){const key=`${t.type}:${['access','guarantee','support','tribute'].includes(t.type)?`${t.a}:${t.b}`:pairKey(t.a,t.b)}`;if(ids.has(t.id)||treatyKeys.has(key)||!country(t.a)||!country(t.b)||t.a===t.b||!date(t.started)||t.expires&&t.expires<=t.started)return false;ids.add(t.id);treatyKeys.add(key);}
 for(const m of d.missions){if(ids.has(m.id)||!country(m.actor)||!country(m.target)||m.actor===m.target||m.remaining>scenario.diplomacy.missionDays)return false;ids.add(m.id);}
 if(Object.keys(world.countries).some((id)=>d.missions.filter((m)=>m.actor===id).length>scenario.diplomacy.diplomats))return false;
 for(const [id,w] of Object.entries(d.wars)){if(id!==w.id||ids.has(id)||!country(w.attacker)||!country(w.defender)||w.attacker===w.defender||!w.attackers.includes(w.attacker)||!w.defenders.includes(w.defender)||!date(w.started)||w.days!==daysBetween(w.started,w.ended??world.date)||w.ended&&(!date(w.ended)||w.ended<w.started)||w.winner&&!([...w.attackers,...w.defenders].includes(w.winner))||Boolean(w.ended)!==Boolean(w.winner))return false;ids.add(id);const members=[...w.attackers,...w.defenders];if(new Set(members).size!==members.length||!members.every(country)||w.target&&!world.provinces[w.target]||[...w.occupations,...w.blockades].some((p)=>!world.provinces[p])||w.battles.some((b)=>!date(b.date)||b.date<w.started||!topology.provinces.has(b.location)&&!topology.sea.has(b.location)||b.winner&&!members.includes(b.winner)))return false;}
 for(const [observer,targets] of Object.entries(d.threat))if(!country(observer)||Object.keys(targets).some((id)=>!country(id)||id===observer))return false;
 for(const [target,members] of Object.entries(d.coalitions))if(!country(target)||members.length<scenario.diplomacy.coalitionMinimum||new Set(members).size!==members.length||members.some((id)=>!country(id)||id===target))return false;
 for(const p of d.peaceOffers){const w=d.wars[p.warId];if(!w||w.ended||!date(p.date)||![w.attacker,w.defender].includes(p.from)||![w.attacker,w.defender].includes(p.to)||p.from===p.to)return false;}
 if(d.history.some((h)=>!country(h.actor)||!country(h.target)||!date(h.date)))return false;
 if([...ids].some((id)=>!/^[tmw][1-9][0-9]*$/.test(id)||Number(id.slice(1))>=d.nextId))return false;
 const friends=new Set<string>(),enemies=new Set<string>();for(const w of activeWars(world)){for(const side of [w.attackers,w.defenders])for(const a of side)for(const b of side)if(a!==b)friends.add(pairKey(a,b));for(const a of w.attackers)for(const b of w.defenders)enemies.add(pairKey(a,b));}if([...friends].some((key)=>enemies.has(key)))return false;
 const copy=structuredClone(world);syncHostilities(copy);return JSON.stringify(copy.military.hostilities)===JSON.stringify(world.military.hostilities);
}
