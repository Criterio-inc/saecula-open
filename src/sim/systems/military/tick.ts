import {settlePeople,crew} from '../population/people';
import {modifiersFor} from '../interior/rules';
import {sameWarSide} from '../diplomacy/rules';
import {nextDay} from '../../calendar';
import type {World,Scenario} from '../../../data/worldSchema';
import type {Formation,Battle} from '../../../data/militarySchema';
import type {SeededRandom} from '../../random';
import type {MilitaryTopology} from './topology';
import {definition,strength,hostile,engaged,movementDays,supplyCapacity,refreshBlockades,removeFormation,transportCapacity,blockedEdge} from './rules';
function sorted(world:World){return Object.values(world.military.formations).sort((a,b)=>a.id.localeCompare(b.id));}
function ready(formation:Formation){return !formation.recruitDays&&!formation.embarkedOn&&!formation.retreating&&strength(formation)>0;}
function loss(world:World,formations:Formation[],amount:number,military:Scenario['military']){let remaining=Math.min(amount,formations.reduce((sum,f)=>sum+strength(f),0)),actual=0;for(const formation of formations)for(const unit of formation.units){const value=Math.min(unit.strength,remaining);unit.strength-=value;settlePeople(world,unit.id,crew(military,unit.type,unit.strength),'loss');remaining-=value;actual+=value;world.military.casualties[formation.owner]=(world.military.casualties[formation.owner]??0)+value;}return actual;}
function escape(world:World,formations:Formation[],scenario:Scenario,topology:MilitaryTopology){let captured=0;for(const formation of formations){if(!strength(formation))continue;const neighbors=formation.kind==='army'?topology.landNeighbors(formation.location).filter((id)=>world.military.controllers[id]===formation.owner):topology.sea.get(formation.location)?.neighbors??[];const target=[...neighbors].sort()[0];if(!target){captured+=loss(world,[formation],strength(formation),scenario.military);continue;}formation.route=[target];formation.remainingDays=movementDays(world,formation,formation.location,target,scenario.military,topology);formation.retreating=true;formation.blockading=false;formation.morale=Math.max(5,formation.morale);}return captured;}
function side(world:World,battle:Battle,owner:string){return sorted(world).filter((formation)=>sameWarSide(world,formation.owner,owner)&&formation.kind===battle.kind&&formation.location===battle.location&&ready(formation));}
function power(world:World,formations:Formation[],phase:'fire'|'shock',scenario:Scenario){const balance=scenario.military;return formations.reduce((sum,formation)=>{const leader=formation.leaderId?world.military.leaders[formation.leaderId]:null;const units=formation.units.reduce((value,unit)=>value+unit.strength*definition(balance,unit.type)[phase],0);return sum+units*(.5+formation.morale/200)*(1+(leader?.[phase]??0)*balance.leaderBonus)*(1+(world.military.technology[formation.owner]??0)*balance.technologyBonus)*(1+modifiersFor(world,formation.owner)[formation.kind==='fleet'?'naval':'combat']);},0);}
function finish(world:World,battle:Battle,winner:string|null,scenario:Scenario){const {attackerIds:_attackers,defenderIds:_defenders,...report}=battle;world.military.reports.push({...report,ended:world.date,winner});world.military.reports=world.military.reports.slice(-scenario.military.reportLimit);delete world.military.battles[battle.id];}
function battleDay(world:World,scenario:Scenario,topology:MilitaryTopology,random:SeededRandom,battle:Battle){
  const balance=scenario.military,attackers=side(world,battle,battle.attacker),defenders=side(world,battle,battle.defender);
  battle.attackerInitial+=attackers.filter((f)=>!battle.attackerIds.includes(f.id)).reduce((sum,f)=>sum+strength(f),0);battle.defenderInitial+=defenders.filter((f)=>!battle.defenderIds.includes(f.id)).reduce((sum,f)=>sum+strength(f),0);
  battle.attackerIds=Array.from(new Set([...battle.attackerIds,...attackers.map((f)=>f.id)]));battle.defenderIds=Array.from(new Set([...battle.defenderIds,...defenders.map((f)=>f.id)]));
  if(!attackers.length||!defenders.length){finish(world,battle,attackers.length?battle.attacker:defenders.length?battle.defender:null,scenario);return;}
  battle.days++;const phase=Math.floor((battle.days-1)/balance.combatPhaseDays)%2===0?'fire':'shock';
  const attackerRoll=random.next(),defenderRoll=random.next(),terrain=topology.provinces.get(battle.location)?.terrain;
  const terrainFactor=terrain==='mountains'?2:terrain==='forest'||terrain==='desert'||terrain==='unknown'?1:0;
  const defense=battle.kind==='army'?1+terrainFactor*balance.terrainDefense+(battle.river?balance.riverPenalty:0)+(battle.strait?balance.straitPenalty:0):1;
  const attackPower=power(world,attackers,phase,scenario),defenderPower=power(world,defenders,phase,scenario);
  const defenderLoss=loss(world,defenders,Math.ceil(attackPower*balance.combatDamage*(.7+attackerRoll*.6)/defense),balance);
  const attackerLoss=loss(world,attackers,Math.ceil(defenderPower*balance.combatDamage*(.7+defenderRoll*.6)),balance);
  battle.attackerLoss+=attackerLoss;battle.defenderLoss+=defenderLoss;
  const attackerSize=attackers.reduce((sum,f)=>sum+strength(f),0),defenderSize=defenders.reduce((sum,f)=>sum+strength(f),0);
  for(const formation of attackers)formation.morale=Math.max(0,formation.morale-balance.combatMoraleBase-attackerLoss/Math.max(1,attackerSize+attackerLoss)*balance.combatMoraleLoss);
  for(const formation of defenders)formation.morale=Math.max(0,formation.morale-balance.combatMoraleBase-defenderLoss/Math.max(1,defenderSize+defenderLoss)*balance.combatMoraleLoss);
  battle.rounds.push({day:battle.days,phase,attackerRoll,defenderRoll,attackerLoss,defenderLoss});
  const attackGone=!attackerSize||attackers.every((f)=>f.morale<=0),defendGone=!defenderSize||defenders.every((f)=>f.morale<=0);
  if(attackGone||defendGone||battle.days>=balance.combatMaxDays){const winner=attackGone&&defendGone?null:attackGone?battle.defender:defendGone?battle.attacker:null;if(winner===battle.defender)battle.attackerLoss+=escape(world,attackers,scenario,topology);if(winner===battle.attacker)battle.defenderLoss+=escape(world,defenders,scenario,topology);if(!winner){battle.attackerLoss+=escape(world,attackers,scenario,topology);battle.defenderLoss+=escape(world,defenders,scenario,topology);}finish(world,battle,winner,scenario);}
}
export function militaryDay(world:World,scenario:Scenario,topology:MilitaryTopology,random:SeededRandom){
  const balance=scenario.military;let changed=false,economyChanged=false;const oldBlockades=JSON.stringify(world.military.blockades);
  for(const formation of sorted(world)){
    if(formation.recruitDays){formation.recruitDays--;changed=true;if(!formation.recruitDays&&formation.kind==='fleet'){const node=topology.coastNodes.get(formation.location)?.[0];if(node)formation.location=node;}continue;}
    if(formation.embarkedOn)continue;
    if(formation.remainingDays&&!engaged(world,formation.id)||formation.retreating&&formation.remainingDays){formation.remainingDays--;changed=true;if(!formation.remainingDays){const target=formation.route.shift();if(target){formation.arrivalFrom=formation.location;formation.arrivalDate=world.date;formation.location=target;for(const id of formation.cargo){const army=world.military.formations[id];if(army)army.location=target;}}if(formation.route.length){if(formation.kind==='army'&&blockedEdge(world,formation,formation.location,formation.route[0]!,topology))formation.route=[];else formation.remainingDays=movementDays(world,formation,formation.location,formation.route[0]!,balance,topology);}else formation.retreating=false;}}
  }
  const groups=new Map<string,Formation[]>();for(const formation of sorted(world))if(ready(formation)){const key=`${formation.kind}:${formation.location}`,group=groups.get(key)??[];group.push(formation);groups.set(key,group);}
  for(const group of groups.values()){
    const first=group.find((a)=>group.some((b)=>hostile(world,a.owner,b.owner))),opponent=first?group.find((f)=>hostile(world,first.owner,f.owner)):undefined;if(!first||!opponent||Object.values(world.military.battles).some((b)=>b.location===first.location&&b.kind===first.kind))continue;
    const recent=(f:Formation)=>Boolean(f.arrivalDate&&(f.arrivalDate===world.date||nextDay(f.arrivalDate)===world.date));
    const moving=group.find((f)=>recent(f)&&(sameWarSide(world,f.owner,first.owner)||sameWarSide(world,f.owner,opponent.owner))),attacker=moving?.owner??first.owner,defender=group.find((f)=>hostile(world,attacker,f.owner))!.owner;
    const attack=group.filter((f)=>sameWarSide(world,f.owner,attacker)),defend=group.filter((f)=>sameWarSide(world,f.owner,defender)),number=world.military.nextId++,id=`b${number}`;
    for(const formation of [...attack,...defend]){formation.route=[];formation.remainingDays=0;formation.blockading=false;}
    world.military.battles[id]={id,location:first.location,kind:first.kind,attacker,defender,attackerIds:attack.map((f)=>f.id),defenderIds:defend.map((f)=>f.id),started:world.date,days:0,attackerInitial:attack.reduce((sum,f)=>sum+strength(f),0),defenderInitial:defend.reduce((sum,f)=>sum+strength(f),0),attackerLoss:0,defenderLoss:0,river:attack.some((f)=>recent(f)&&f.arrivalFrom&&topology.crossesRiver(f.arrivalFrom,f.location)),strait:attack.some((f)=>recent(f)&&f.arrivalFrom&&(topology.isStrait(f.arrivalFrom,f.location)||topology.sea.has(f.arrivalFrom))),rounds:[]};changed=true;
  }
  for(const battle of Object.values(world.military.battles).sort((a,b)=>a.id.localeCompare(b.id))){battleDay(world,scenario,topology,random,battle);changed=true;}
  refreshBlockades(world,topology);if(JSON.stringify(world.military.blockades)!==oldBlockades)economyChanged=true;
  const locations=new Map<string,Formation[]>();for(const formation of sorted(world))if(formation.kind==='army'&&!formation.recruitDays&&!formation.embarkedOn&&strength(formation)>0){const list=locations.get(formation.location)??[];list.push(formation);locations.set(formation.location,list);}
  for(const [id,armies] of locations){
    const capacity=supplyCapacity(world,id,balance,topology),total=armies.reduce((sum,f)=>sum+strength(f),0),ratio=total/Math.max(1,capacity),rate=Math.min(balance.attritionCap,Math.max(0,ratio-1)*balance.attritionRate);
    if(rate>0){const attritionLoss=loss(world,armies,Math.ceil(total*rate),balance);if(world.military.sieges[id])world.military.sieges[id]!.attackerLoss+=attritionLoss;changed=true;}
    const besiegers=armies.filter((f)=>!f.remainingDays&&!f.retreating&&!engaged(world,f.id));const owner=world.military.controllers[id],attacker=besiegers.find((f)=>hostile(world,f.owner,owner));if(!attacker)continue;
    const fort=world.military.forts[id]!;
    if(!fort.level||!fort.garrison){world.military.controllers[id]=captor(world,id,attacker.owner);economyChanged=true;delete world.military.sieges[id];changed=true;continue;}
    const siege=world.military.sieges[id]??{provinceId:id,attacker:attacker.owner,defender:owner!,started:world.date,days:0,progress:0,initialGarrison:fort.garrison,attackerInitial:0,attackerLoss:0};
    if(siege.attacker!==attacker.owner){delete world.military.sieges[id];continue;}
    world.military.sieges[id]=siege;const force=besiegers.filter((f)=>sameWarSide(world,f.owner,attacker.owner)),forceSize=force.reduce((sum,f)=>sum+strength(f),0);if(forceSize<fort.garrison)continue;
    siege.attackerInitial=Math.max(siege.attackerInitial,forceSize+siege.attackerLoss);siege.days++;const artillery=force.reduce((sum,f)=>sum+f.units.filter((u)=>u.type==='artillery').reduce((value,u)=>value+u.strength/definition(balance,u.type).size,0),0),leader=Math.max(0,...force.map((f)=>f.leaderId?world.military.leaders[f.leaderId]?.siege??0:0));
    const coastal=topology.coastNodes.has(id),blockaded=world.military.blockades[id]?.includes(attacker.owner)??false;
    siege.progress+=Math.max(0,1+Math.floor(random.next()*6)+Math.floor(artillery*2)+leader-fort.level-(coastal&&!blockaded?balance.siegeUnblockedPenalty:0));
    const before=fort.garrison;fort.garrison=Math.max(0,fort.garrison-Math.max(1,Math.floor(fort.garrison*balance.siegeDailyLoss)));
    settlePeople(world,`fort:${id}`,fort.garrison,'loss');world.military.casualties[siege.defender]=(world.military.casualties[siege.defender]??0)+before-fort.garrison;
    if(siege.progress>=balance.siegeTarget||!fort.garrison){world.military.controllers[id]=captor(world,id,attacker.owner);economyChanged=true;world.military.reports.push({id:`r${world.military.nextId++}`,kind:'siege',location:id,started:siege.started,ended:world.date,attacker:siege.attacker,defender:siege.defender,winner:siege.attacker,days:siege.days,attackerInitial:siege.attackerInitial,defenderInitial:siege.initialGarrison,attackerLoss:siege.attackerLoss,defenderLoss:siege.initialGarrison,river:false,strait:false,rounds:[]});world.military.casualties[siege.defender]=(world.military.casualties[siege.defender]??0)+fort.garrison;settlePeople(world,`fort:${id}`,0,'loss');fort.garrison=0;delete world.military.sieges[id];}changed=true;
  }
  for(const [id] of Object.entries(world.military.sieges))if(!locations.get(id)?.some((f)=>f.owner===world.military.sieges[id]!.attacker&&!f.remainingDays&&!f.retreating&&!engaged(world,f.id)))delete world.military.sieges[id];
  for(const formation of sorted(world)){
    if(formation.kind==='fleet'&&formation.cargo.length){const cargo=formation.cargo.map((id)=>world.military.formations[id]!).filter(Boolean),excess=cargo.reduce((sum,f)=>sum+strength(f),0)-transportCapacity(formation,balance);if(excess>0){loss(world,cargo,excess,balance);changed=true;}}
    if(!engaged(world,formation.id)&&!formation.recruitDays&&formation.morale<balance.moraleMax){formation.morale=Math.min(balance.moraleMax,formation.morale+balance.moraleRecovery);changed=true;}
    if(!strength(formation)&&!engaged(world,formation.id)){removeFormation(world,formation.id);changed=true;economyChanged=true;}
  }
  world.military.reports=world.military.reports.slice(-balance.reportLimit);if(changed)world.military.revision++;if(economyChanged)world.economyRevision++;world.rngState=random.getState();
}
/** En allierad som återtar en ockuperad provins lämnar tillbaka den till ägaren i stället för att själv behålla kontrollen. */
export function captor(world:World,id:string,attacker:string){const owner=world.ownership[id];return owner&&owner!==attacker&&!hostile(world,owner,attacker)?owner:attacker;}
