import {settlePeople,crew} from '../population/people';
import {modifiersFor} from '../interior/rules';
import {militaryAccess} from '../diplomacy/rules';
import type {ProvinceState,World} from '../../../data/worldSchema';
import type {Formation,MilitaryBalance,UnitKind} from '../../../data/militarySchema';
import type {LandTopology,MilitaryTopology} from './topology';
export function definition(balance:MilitaryBalance,type:UnitKind){return balance.units.find((unit)=>unit.id===type)!;}
export function strength(formation:Formation){return formation.units.reduce((sum,unit)=>sum+unit.strength,0);}
export function hostile(world:World,a:string|null|undefined,b:string|null|undefined){return Boolean(a&&b&&a!==b&&world.military.hostilities.some((pair)=>pair.includes(a)&&pair.includes(b)));}
export function engaged(world:World,id:string){return Object.values(world.military.battles).some((battle)=>[...battle.attackerIds,...battle.defenderIds].includes(id));}
export function transportCapacity(formation:Formation,balance:MilitaryBalance){return formation.units.reduce((sum,unit)=>sum+Math.floor(definition(balance,unit.type).transport*unit.strength/definition(balance,unit.type).size),0);}
export function provinceSupply(province:ProvinceState|undefined,terrain:keyof MilitaryBalance['supplyTerrain'],balance:MilitaryBalance){const development=province?.development;const total=development?development.tax+development.production+development.manpower:0;return Math.floor((balance.supplyBase+total*balance.supplyPerDevelopment)*balance.supplyTerrain[terrain]*(1+(province?.infrastructure.supply??0)));}
export function supplyCapacity(world:World,id:string,balance:MilitaryBalance,topology:MilitaryTopology){const province=topology.provinces.get(id);return province?.kind==='land'?Math.floor(provinceSupply(world.provinces[id],province.terrain==='sea'?'unknown':province.terrain,balance)*(1+modifiersFor(world,world.ownership[id]??'').supply)):0;}
export function movementDays(world:World,formation:Formation,from:string,to:string,balance:MilitaryBalance,topology:LandTopology){
  const a=topology.point(from),b=topology.point(to),distance=Math.hypot(a[0]-b[0],a[1]-b[1]);
  const maneuver=formation.leaderId?world.military.leaders[formation.leaderId]?.maneuver??0:0;
  if(formation.kind==='fleet')return Math.max(1,Math.ceil(distance/balance.seaKmPerDay/(1+modifiersFor(world,formation.owner).movement)/(1+maneuver*balance.leaderBonus)));
  const province=topology.provinces.get(to),terrain=province?.terrain==='sea'?'unknown':province?.terrain??'unknown';
  return Math.max(1,Math.ceil(distance/balance.landKmPerDay*(1-(world.provinces[to]?.infrastructure.movement??0))/(1+modifiersFor(world,formation.owner).movement)*balance.terrainDays[terrain]/(1+maneuver*balance.leaderBonus)))+(topology.isStrait(from,to)?balance.straitDays:0);
}
export function militaryMaintenance(world:World,countryId:string,balance:MilitaryBalance){let army=0,fleet=0;for(const formation of Object.values(world.military.formations))if(formation.owner===countryId)for(const unit of formation.units){const amount=definition(balance,unit.type).maintenance;if(formation.kind==='army')army+=amount;else fleet+=amount;}const fort=Object.entries(world.military.forts).filter(([id])=>world.ownership[id]===countryId).reduce((sum,[,value])=>sum+value.level*balance.fortMaintenance,0);return {army,fleet,fort};}
export function isAccessible(world:World,countryId:string,provinceId:string){const owner=world.ownership[provinceId];return Boolean(owner&&(militaryAccess(world,countryId,owner)||hostile(world,countryId,owner)));}
export function blockedEdge(world:World,formation:Formation,from:string,to:string,topology:LandTopology){
  if(topology.isStrait(from,to)&&[...(world.military.blockades[from]??[]),...(world.military.blockades[to]??[])].some((owner)=>hostile(world,formation.owner,owner)))return true;
  if(world.military.controllers[from]===formation.owner||world.military.controllers[to]===formation.owner)return false;
  const nearby=[from,...topology.landNeighbors(from)].find((id)=>world.military.forts[id]?.level&&world.military.forts[id]!.garrison>0&&hostile(world,formation.owner,world.military.controllers[id]));
  return Boolean(nearby&&to!==nearby);
}
export function refreshBlockades(world:World,topology:MilitaryTopology){const result:Record<string,string[]>={};for(const fleet of Object.values(world.military.formations))if(fleet.kind==='fleet'&&fleet.units.some((unit)=>unit.type!=='transport'&&unit.strength>0)&&fleet.blockading&&!fleet.recruitDays&&!fleet.remainingDays&&!engaged(world,fleet.id)&&strength(fleet)>0)for(const id of topology.sea.get(fleet.location)?.coasts??[])if(hostile(world,fleet.owner,world.ownership[id])){const owners=result[id]??[];if(!owners.includes(fleet.owner))owners.push(fleet.owner);result[id]=owners.sort();}world.military.blockades=result;}
export function removeFormation(world:World,id:string){const formation=world.military.formations[id];if(!formation)return;if(formation.embarkedOn){const fleet=world.military.formations[formation.embarkedOn];if(fleet)fleet.cargo=fleet.cargo.filter((cargo)=>cargo!==id);}for(const cargo of formation.cargo){const army=world.military.formations[cargo];if(army){world.military.casualties[army.owner]=(world.military.casualties[army.owner]??0)+strength(army);for(const unit of army.units)settlePeople(world,unit.id,0,'loss');delete world.military.formations[cargo];}}for(const unit of formation.units)settlePeople(world,unit.id,0,'loss');delete world.military.formations[id];}

export function reinforcementQuote(formation:Formation,balance:MilitaryBalance){const missing=formation.units.map((unit)=>{const type=definition(balance,unit.type),fraction=(type.size-unit.strength)/type.size;return {unit,type,cost:Math.ceil(type.cost*fraction),manpower:type.manpower-crew(balance,unit.type,unit.strength)};});return {missing,cost:missing.reduce((sum,item)=>sum+item.cost,0),manpower:missing.reduce((sum,item)=>sum+item.manpower,0)};}

export function allMilitaryMaintenance(world:World,balance:MilitaryBalance){
  const costs:Record<string,{army:number;fleet:number;fort:number}>={};
  const get=(id:string)=>costs[id]??(costs[id]={army:0,fleet:0,fort:0});
  for(const formation of Object.values(world.military.formations)){const country=get(formation.owner);for(const unit of formation.units)country[formation.kind==='army'?'army':'fleet']+=definition(balance,unit.type).maintenance;}
  for(const id in world.military.forts){const fort=world.military.forts[id]!,owner=world.ownership[id];if(fort.level&&owner)get(owner).fort+=fort.level*balance.fortMaintenance;}
  return costs;
}

export function hasHostilities(world:World,owner:string){return world.military.hostilities.some((pair)=>pair.includes(owner));}
