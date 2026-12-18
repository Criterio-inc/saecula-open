import {validGovernance} from '../governance/validate';
import {daysBetween} from '../diplomacy/rules';
import type {World,Scenario} from '../../../data/worldSchema';
import {calculateModifiers} from './rules';
export function validInterior(world:World,scenario:Scenario){
 if(!validGovernance(world,scenario))return false;
 const state=world.interior,exact=(a:object,b:object)=>Object.keys(a).sort().join('|')===Object.keys(b).sort().join('|'),religions=new Set(scenario.identity.religions.map((r)=>r.id)),cultures=new Set(scenario.identity.cultures.map((c)=>c.id));
 if(!exact(state.countries,world.countries)||!exact(state.provinces,world.provinces))return false;
 const sourceIds=new Set(scenario.identity.sources.map((s)=>s.id));
 for(const [id,c] of Object.entries(state.countries)){
  if(c.centralization>scenario.interior.centralizationMaximum||c.acceptedCultures.length>scenario.interior.maximumAcceptedCultures)return false;

  if(c.faith&&!religions.has(c.faith)||c.primaryCulture&&!cultures.has(c.primaryCulture)||c.acceptedCultures.some((v)=>!cultures.has(v)||v===c.primaryCulture)||new Set(c.acceptedCultures).size!==c.acceptedCultures.length||Object.keys(c.traditions).length>scenario.interior.maximumTraditionGroups)return false;
  for(const [group,n] of Object.entries(c.traditions))if(!scenario.knowledge.traditions.some((g)=>g.id===group)||n<1||n>7)return false;
  if(c.nationalTradition&&!scenario.knowledge.national.some((n)=>n.countryId===id)||c.lastReform&&(c.lastReform<world.startDate||c.lastReform>world.date))return false;
  const initial=scenario.identity.countries.find((v)=>v.countryId===id);if(c.faithOrigin==='documented'&&c.faith!==initial?.religion||c.primaryCultureOrigin==='documented'&&c.primaryCulture!==initial?.culture)return false;
  if(Boolean(c.faith)===(c.faithOrigin==='unknown')||Boolean(c.primaryCulture)===(c.primaryCultureOrigin==='unknown'))return false;
  const program=c.culturalProgram;if(program&&(!world.provinces[program.provinceId]||world.ownership[program.provinceId]!==id||!cultures.has(program.culture)||program.culture!==c.primaryCulture||program.totalMonths!==scenario.interior.missionMonths||program.remainingMonths>program.totalMonths||program.started<world.startDate||program.started>world.date))return false;
  const m=c.mission;if(m&&(!world.provinces[m.provinceId]||world.ownership[m.provinceId]!==id||!religions.has(m.religion)||m.religion!==c.faith||m.totalMonths!==scenario.interior.missionMonths||m.remainingMonths>m.totalMonths||m.started<world.startDate||m.started>world.date))return false;
  if(JSON.stringify(world.countries[id]!.modifiers)!==JSON.stringify(calculateModifiers(world,scenario,id))||world.military.technology[id]!==c.technology.military)return false;
 }
 for(const [id,p] of Object.entries(state.provinces)){
  if(p.religion&&!religions.has(p.religion)||p.culture&&!cultures.has(p.culture)||p.source.some((s)=>!sourceIds.has(s))||Boolean(p.religion)===(p.religionOrigin==='unknown')||Boolean(p.culture)===(p.cultureOrigin==='unknown'))return false;
  const initial=scenario.identity.provinces.find((v)=>v.provinceId===id);
  if(p.religionOrigin==='documented'&&p.religion!==initial?.religion||p.cultureOrigin==='documented'&&p.culture!==initial?.culture)return false;
 }
 for(const [id,r] of Object.entries(state.rebellions)){
  if(id!==r.id||!/^rebel-[1-9][0-9]*$/.test(id)||Number(id.slice(6))>=state.nextId||!world.countries[r.countryId]||!world.provinces[r.provinceId]||r.targetCountryId&&!world.countries[r.targetCountryId]||r.started<world.startDate||r.started>world.date||r.occupationDays>daysBetween(r.started,r.ended??world.date)||r.ended&&(r.ended<r.started||r.ended>world.date)||Boolean(r.ended)!==Boolean(r.outcome)||r.demand==='independence'&&(!r.targetCountryId||r.targetCountryId!==world.diplomacy.homelands[r.provinceId]||r.targetCountryId===r.countryId)||r.demand!=='independence'&&r.targetCountryId!==null)return false;
 }
 if(Object.entries(state.cooldowns).some(([id,date])=>!world.provinces[id]||date<world.startDate||date>world.date)||state.history.some((e)=>!world.countries[e.countryId]||e.date<world.startDate||e.date>world.date))return false;
 return state.totals.rebellions===Object.keys(state.rebellions).length&&state.totals.defeated===Object.values(state.rebellions).filter((r)=>r.outcome==='defeated').length&&state.totals.independences===Object.values(state.rebellions).filter((r)=>r.outcome==='independence').length&&state.totals.concessions===Object.values(state.rebellions).filter((r)=>r.outcome==='concession').length;
}
