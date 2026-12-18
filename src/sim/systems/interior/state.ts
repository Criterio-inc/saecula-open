import type {World,Scenario} from '../../../data/worldSchema';
import type {AtlasMap} from '../../../data/mapSchema';
import {estates} from '../../../data/interiorSchema';
import {refreshModifiers} from './rules';

export function initializeInterior(world:World,map:AtlasMap,scenario:Scenario){
 for(const id of Object.keys(world.countries)){
  const identity=scenario.identity.countries.find((c)=>c.countryId===id),b=scenario.interior;
  world.interior.countries[id]={politics:{origin:'game-model',governmentOrigin:world.countries[id]!.government?'catalog':'unknown',governmentChanged:null,basis:{date:world.date,receipts:0,agriculture:0,craft:0,trade:0,supply:100},enacted:{},project:null,cooldownUntil:null,completed:0,cancelled:0,backlashes:0,governmentChanges:0},groups:Object.fromEntries(estates.map(g=>[g,{influence:b.initialInfluence[g],loyalty:b.initialLoyalty,privileged:false}])) as Record<typeof estates[number],{influence:number;loyalty:number;privileged:boolean}>,centralization:0,lastReform:null,faith:identity?.religion??null,faithOrigin:identity?.religion?'documented':'unknown',primaryCulture:identity?.culture??null,primaryCultureOrigin:identity?.culture?'documented':'unknown',acceptedCultures:[],tolerance:0,mission:null,culturalProgram:null,technology:{administration:0,diplomacy:0,military:0},traditions:{},nationalTradition:0};
  refreshModifiers(world,scenario,id);
 }
 for(const p of map.provinces)if(p.kind==='land'){
  const identity=scenario.identity.provinces.find((item)=>item.provinceId===p.id);
  world.interior.provinces[p.id]={religion:identity?.religion??null,culture:identity?.culture??null,religionOrigin:identity?.religion?'documented':'unknown',cultureOrigin:identity?.culture?'documented':'unknown',source:identity?.source??[]};
 }
}
