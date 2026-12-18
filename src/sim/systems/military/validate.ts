import {actorExists} from '../interior/rules';
import {sameWarSide,warAgainst} from '../diplomacy/rules';
import type {World,Scenario} from '../../../data/worldSchema';
import type {MilitaryTopology} from './topology';
import {definition,strength,transportCapacity,hostile} from './rules';
export function validMilitary(world:World,scenario:Scenario,topology:MilitaryTopology){
  const military=world.military,ids=new Set<string>(),unitIds=new Set<string>();
  const country=(id:string|null)=>id===null||actorExists(world,id);
  const assignedLeaders=new Set<string>();
  const exact=(a:object,b:object)=>Object.keys(a).sort().join('|')===Object.keys(b).sort().join('|');
  if(!exact(military.controllers,world.provinces)||!exact(military.forts,world.provinces)||!exact(military.technology,{...world.countries,...world.interior.rebellions})||!exact(military.manpowerSpent,{...world.countries,...world.interior.rebellions})||!exact(military.casualties,{...world.countries,...world.interior.rebellions}))return false;
  if(military.hostilities.some(([a,b])=>!country(a)||!country(b)||a===b))return false;
  if(Object.values(military.controllers).some((id)=>!country(id)))return false;
  if(Object.entries(military.controllers).some(([id,controller])=>world.ownership[id]===null?controller!==null:controller!==world.ownership[id]&&!hostile(world,world.ownership[id],controller)))return false;
  if(Object.values(military.forts).some((fort)=>fort.garrison>fort.level*scenario.military.fortGarrison))return false;
  for(const [id,leader] of Object.entries(military.leaders)){if(id!==leader.id||!country(leader.owner))return false;ids.add(id);}
  for(const [id,formation] of Object.entries(military.formations)){
    if(id!==formation.id||!actorExists(world,formation.owner)||ids.has(id))return false;ids.add(id);
    if(world.interior.rebellions[formation.owner]&&(world.interior.rebellions[formation.owner]!.ended||formation.kind!=='army'||formation.units.some((u)=>u.type!=='levy')||formation.leaderId||formation.embarkedOn))return false;
    if(formation.leaderId){const leader=military.leaders[formation.leaderId];if(!leader||leader.owner!==formation.owner||leader.kind!==formation.kind||assignedLeaders.has(leader.id))return false;assignedLeaders.add(leader.id);}
    if(formation.arrivalFrom&&!topology.provinces.has(formation.arrivalFrom)&&!topology.sea.has(formation.arrivalFrom))return false;
    if(formation.arrivalDate&&(formation.arrivalDate<world.startDate||formation.arrivalDate>world.date))return false;
    if(formation.embarkedOn){const fleet=military.formations[formation.embarkedOn];if(formation.kind!=='army'||!fleet||fleet.owner!==formation.owner||fleet.kind!=='fleet'||!fleet.cargo.includes(id)||fleet.location!==formation.location||formation.route.length)return false;}
    else if(formation.kind==='army'&&!world.provinces[formation.location])return false;
    else if(formation.kind==='fleet'&&!topology.sea.has(formation.location)&&!(formation.recruitDays&&topology.coastNodes.has(formation.location)))return false;
    if(new Set(formation.cargo).size!==formation.cargo.length||formation.kind==='army'&&formation.cargo.length)return false;
    for(const cargoId of formation.cargo){const army=military.formations[cargoId];if(!army||army.embarkedOn!==id||army.kind!=='army'||army.owner!==formation.owner)return false;}
    if(formation.cargo.reduce((sum,cargo)=>sum+strength(military.formations[cargo]!),0)>transportCapacity(formation,scenario.military))return false;
    for(const unit of formation.units){const type=definition(scenario.military,unit.type);if(!type||type.domain!==formation.kind||unit.strength>type.size||unitIds.has(unit.id))return false;unitIds.add(unit.id);ids.add(unit.id);}
    let from=formation.location;for(const to of formation.route){if(!(formation.kind==='army'?topology.landNeighbors(from):topology.sea.get(from)?.neighbors??[]).includes(to))return false;from=to;}
    if(Boolean(formation.remainingDays)!==Boolean(formation.route.length))return false;
  }
  for(const [id,battle] of Object.entries(military.battles)){if(battle.started<world.startDate||battle.started>world.date||id!==battle.id||battle.days>scenario.military.combatMaxDays||!(battle.kind==='army'?world.provinces[battle.location]:topology.sea.has(battle.location))||!country(battle.attacker)||!country(battle.defender)||battle.attacker===battle.defender||!military.exercise&&!warAgainst(world,battle.attacker,battle.defender)&&!hostile(world,battle.attacker,battle.defender))return false;ids.add(id);const participants=[...battle.attackerIds,...battle.defenderIds];if(new Set(participants).size!==participants.length||participants.some((id)=>!military.formations[id]))return false;if(battle.attackerIds.some((id)=>!sameWarSide(world,military.formations[id]!.owner,battle.attacker)||military.formations[id]!.kind!==battle.kind)||battle.defenderIds.some((id)=>!sameWarSide(world,military.formations[id]!.owner,battle.defender)||military.formations[id]!.kind!==battle.kind))return false;}
  for(const [id,siege] of Object.entries(military.sieges))if(siege.started<world.startDate||siege.started>world.date||id!==siege.provinceId||!world.provinces[id]||!country(siege.attacker)||!country(siege.defender))return false;
  if(new Set(military.reports.map((report)=>report.id)).size!==military.reports.length)return false;
  for(const report of military.reports){ids.add(report.id);if(report.started<world.startDate||report.started>report.ended||report.ended>world.date||!country(report.attacker)||!country(report.defender)||report.winner!==null&&!country(report.winner)||!world.provinces[report.location]&&!topology.sea.has(report.location))return false;}
  for(const [id,owners] of Object.entries(military.blockades))if(!world.provinces[id]||owners.some((owner)=>!country(owner)))return false;
  return [...ids].every((id)=>/^[fulbr][1-9][0-9]*$/.test(id)&&Number(id.slice(1))<military.nextId);
}
