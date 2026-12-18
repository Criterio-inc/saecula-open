import {validGovernanceCatalog} from '../sim/systems/governance/validate';
import type {Scenario} from './worldSchema';
import type {AtlasMap} from './mapSchema';
export function validInteriorCatalog(scenario:Scenario,map:AtlasMap){
 if(!validGovernanceCatalog(scenario))return false;
 const {identity,knowledge,interior}=scenario,countries=new Set(scenario.countries.map((c)=>c.id)),provinces=new Set(map.provinces.filter((p)=>p.kind==='land').map((p)=>p.id)),sources=new Set(identity.sources.map((s)=>s.id)),religions=new Set(identity.religions.map((r)=>r.id)),cultures=new Set(identity.cultures.map((c)=>c.id));
 const unique=(ids:string[])=>new Set(ids).size===ids.length;
 if(!unique([...identity.sources.map((s)=>s.id)])||!unique(identity.religions.map((r)=>r.id))||!unique(identity.cultures.map((c)=>c.id))||!unique(identity.countries.map((c)=>c.countryId))||!unique(identity.provinces.map((c)=>c.provinceId)))return false;
 for(const item of [...identity.countries,...identity.provinces])if(item.religion&&!religions.has(item.religion)||item.culture&&!cultures.has(item.culture)||!item.source.length||item.source.some((s)=>!sources.has(s)))return false;
 if(identity.countries.some((c)=>!countries.has(c.countryId))||identity.provinces.some((p)=>!provinces.has(p.provinceId)))return false;
 if([...knowledge.tracks.map((t)=>t.id)].sort().join('|')!=='administration|diplomacy|military'||!unique(knowledge.traditions.map((g)=>g.id))||!unique(knowledge.national.map((g)=>g.countryId))||knowledge.national.some((g)=>!countries.has(g.countryId)))return false;
 for(const track of knowledge.tracks)if(track.levels.some((level,i)=>level.level!==i+1||i>0&&level.year<track.levels[i-1]!.year))return false;
 for(const group of [...knowledge.traditions,...knowledge.national])if(group.steps.some((step,i)=>step.level!==i+1))return false;
 if(Object.values(interior.initialInfluence).some((value)=>value+interior.privilegeInfluence>100)||interior.initialLoyalty>100||interior.crisisInfluence>100||interior.crisisLoyalty>100||interior.autonomyMaximum>100)return false;
 if(interior.centralizationMaximum>5||interior.rebellionMonthlyChance>1||interior.rebellionPopulationShare>1||interior.maximumAcceptedCultures>3||interior.techBasePower<=0||interior.missionMonths<1||interior.rebellionMinimumStrength>interior.rebellionMaximumStrength||interior.privilegePower>scenario.balance.powerCap)return false;
 return true;
}
