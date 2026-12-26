import {availablePeople,takePeople,settlePeople,settleFormation,grantExercisePeople} from '../population/people';
import type {World,Scenario} from '../../../data/worldSchema';
import type {Formation,UnitKind} from '../../../data/militarySchema';
import type {SimCommand,SimResponse} from '../../protocol';
import type {SeededRandom} from '../../random';
import type {MilitaryTopology} from './topology';
import {planMarch} from './march';
import {definition,strength,engaged,hasHostilities,transportCapacity,movementDays,isAccessible,refreshBlockades,removeFormation,reinforcementQuote} from './rules';
type ErrorCode=Extract<SimResponse,{type:'error'}>['code'];
export const militaryCommands=new Set(['recruit','moveFormation','mergeFormations','splitFormation','appointLeader','buildFort','embark','disembark','blockade','retreat','dismissFormation','reinforceFormation','beginExercise']);
export function newFormation(world:World,scenario:Scenario,owner:string,location:string,type:UnitKind,ready=false):Formation {
  const unit=definition(scenario.military,type),number=world.military.nextId++,id=`f${number}`;
  const formation:Formation={id,owner,kind:unit.domain,location,units:[{id:`u${number}`,type,strength:unit.size}],morale:scenario.military.moraleMax,leaderId:null,recruitDays:ready?0:unit.recruitDays,route:[],remainingDays:0,arrivalFrom:null,arrivalDate:null,retreating:false,embarkedOn:null,cargo:[],blockading:false};
  const country=world.countries[owner]!;country.treasury-=unit.cost;country.ledger.recruitment+=unit.cost;country.manpower-=unit.manpower;world.military.manpowerSpent[owner]=(world.military.manpowerSpent[owner]??0)+unit.manpower;world.military.formations[id]=formation;takePeople(world,scenario.balance,owner,unit.manpower,formation.units[0]!.id,'unit',location);return formation;
}
export function handleMilitary(world:World,scenario:Scenario,topology:MilitaryTopology,random:SeededRandom,command:SimCommand):ErrorCode|null {
  const balance=scenario.military,player=world.playerId,country=player?world.countries[player]:null;
  if(command.type==='beginExercise'){
    if(world.military.exercise)return 'LIMIT_REACHED';
    for(const key of Object.keys(world.demography.service))settlePeople(world,key,0,'returned');
    world.interior.rebellions={};world.interior.cooldowns={};Object.assign(world.interior.totals,{rebellions:0,defeated:0,concessions:0,independences:0});for(const key of Object.keys(world.military.technology))if(!world.countries[key]){delete world.military.technology[key];delete world.military.casualties[key];delete world.military.manpowerSpent[key];}
    world.ai.enabled=false;world.ai.spectator=false;world.ai.peaceOffers=[];world.ai.diplomaticOffers=[];
    world.diplomacy={...world.diplomacy,wars:{},treaties:[],subjects:{},missions:[],peaceOffers:[]};
    for(const id of ['sweden','denmark'])if(!world.countries[id])return 'INVALID_OWNER';
    if(!topology.landNeighbors('varend').includes('north-scania'))return 'NO_ROUTE';
    world.military={...world.military,exercise:true,nextId:1,formations:{},leaders:{},battles:{},sieges:{},reports:[],blockades:{},hostilities:[['denmark','sweden']],controllers:{...world.ownership},forts:Object.fromEntries(Object.keys(world.provinces).map((id)=>[id,{level:0,garrison:0}]))};
    world.playerId='sweden';world.paused=true;
    grantExercisePeople(world,scenario.balance,'varend',balance.exerciseManpower);grantExercisePeople(world,scenario.balance,'north-scania',balance.exerciseManpower);
    for(const id of ['sweden','denmark']){const c=world.countries[id]!;c.treasury+=balance.exerciseTreasury;c.ledger.exerciseGrant+=balance.exerciseTreasury;c.manpower+=balance.exerciseManpower;}
    const army=newFormation(world,scenario,'sweden','varend','infantry',true),support=newFormation(world,scenario,'sweden','varend','artillery',true);army.units.push(...support.units);delete world.military.formations[support.id];
    newFormation(world,scenario,'denmark','north-scania','infantry',true);
    for(const id of ['north-scania','zealand']){world.military.forts[id]={level:1,garrison:balance.fortGarrison};const c=world.countries.denmark!;c.treasury-=balance.fortCost;c.ledger.forts+=balance.fortCost;c.manpower-=balance.fortGarrison;world.military.manpowerSpent.denmark!+=balance.fortGarrison;takePeople(world,scenario.balance,'denmark',balance.fortGarrison,`fort:${id}`,'garrison',id);}
    const sea=topology.coastNodes.get('varend')?.find((id)=>topology.sea.get(id)?.zoneId==='sea-kalmar-sound');
    const enemySea=sea?topology.sea.get(sea)?.neighbors.find((id)=>topology.sea.get(id)?.zoneId==='sea-bornholm-sea'):undefined;
    if(sea&&enemySea){const fleet=newFormation(world,scenario,'sweden',sea,'galley',true);for(let i=0;i<2;i++){const ship=newFormation(world,scenario,'sweden',sea,'transport',true);fleet.units.push(...ship.units);delete world.military.formations[ship.id];}newFormation(world,scenario,'denmark',enemySea,'galley',true);}
    world.military.revision++;world.economyRevision++;return null;
  }
  if(!country||!player)return 'NO_PLAYER';
  if(command.type==='recruit'){
    const province=topology.provinces.get(command.provinceId),unit=definition(balance,command.unitType);
    if(!province||province.kind!=='land')return 'INVALID_PROVINCE';if(world.ownership[province.id]!==player||world.military.controllers[province.id]!==player)return 'NOT_OWNED';
    if(unit.domain==='fleet'&&!topology.coastNodes.get(province.id)?.length)return 'INVALID_COAST';
    if(country.treasury<unit.cost)return 'INSUFFICIENT_FUNDS';if(country.manpower<unit.manpower||availablePeople(world,player,scenario.balance)<unit.manpower)return 'INSUFFICIENT_MANPOWER';
    newFormation(world,scenario,player,province.id,unit.id);
  } else if(command.type==='buildFort'){
    const province=world.provinces[command.provinceId],fort=world.military.forts[command.provinceId];if(!province||!fort)return 'INVALID_PROVINCE';if(world.ownership[province.id]!==player||world.military.controllers[province.id]!==player)return 'NOT_OWNED';if(fort.level>=balance.fortMaximum)return 'LIMIT_REACHED';
    const cost=balance.fortCost*(fort.level+1);if(country.treasury<cost)return 'INSUFFICIENT_FUNDS';if(country.manpower<balance.fortGarrison||availablePeople(world,player,scenario.balance)<balance.fortGarrison)return 'INSUFFICIENT_MANPOWER';country.treasury-=cost;country.ledger.forts+=cost;country.manpower-=balance.fortGarrison;world.military.manpowerSpent[player]!+=balance.fortGarrison;fort.level++;fort.garrison+=balance.fortGarrison;takePeople(world,scenario.balance,player,balance.fortGarrison,`fort:${province.id}`,'garrison',province.id);
  } else if('formationId' in command){
    const formation=world.military.formations[command.formationId];if(!formation)return 'INVALID_FORMATION';if(formation.owner!==player)return 'NOT_OWNED';
    if(command.type==='retreat'){
      if(!engaged(world,formation.id))return 'FORMATION_BUSY';const targets=formation.kind==='army'?topology.landNeighbors(formation.location).filter((id)=>world.military.controllers[id]===player):topology.sea.get(formation.location)?.neighbors??[];const target=[...targets].sort()[0];if(!target)return 'NO_ROUTE';formation.route=[target];formation.remainingDays=movementDays(world,formation,formation.location,target,balance,topology);formation.retreating=true;formation.blockading=false;
    }else{
      // En här på marsch får en ny order mitt i vägen och börjar om från landskapet den lämnade. Flyende styrkor lyssnar inte.
      const redirect=command.type==='moveFormation'&&!formation.retreating;
      if(formation.recruitDays||formation.remainingDays&&!redirect||formation.embarkedOn||engaged(world,formation.id))return 'FORMATION_BUSY';
      if(command.type==='moveFormation'){
        const land=formation.kind==='army';if(land&&!isAccessible(world,player,command.targetId))return 'MILITARY_ACCESS';if(!land&&!topology.sea.has(command.targetId))return 'INVALID_COAST';
        const plan=planMarch(world,formation,command.targetId,balance,topology,(id)=>topology.sea.get(id)?.neighbors??[]);if(!plan)return 'NO_ROUTE';
        const route=plan.route;if(formation.remainingDays&&route[0]===formation.route[0]){formation.route=route;world.military.revision++;return null;}formation.route=route;formation.remainingDays=route.length?movementDays(world,formation,formation.location,route[0]!,balance,topology):0;formation.blockading=false;formation.retreating=false;
      }else if(command.type==='appointLeader'){
        if(formation.leaderId)return 'LIMIT_REACHED';if(country.treasury<balance.leaderCost)return 'INSUFFICIENT_FUNDS';if(country.power.military<balance.leaderPower)return 'INSUFFICIENT_POWER';
        const number=world.military.nextId++,id=`l${number}`,attribute=()=>Math.floor(random.next()*5);world.military.leaders[id]={id,owner:player,kind:formation.kind,number,fire:attribute(),shock:attribute(),maneuver:attribute(),siege:attribute(),source:balance.source};formation.leaderId=id;country.treasury-=balance.leaderCost;country.ledger.leaders+=balance.leaderCost;country.power.military-=balance.leaderPower;country.powerLedger.spent.military+=balance.leaderPower;
      }else if(command.type==='mergeFormations'){
        const other=world.military.formations[command.otherId];if(!other||other.id===formation.id)return 'INVALID_FORMATION';if(other.owner!==player)return 'NOT_OWNED';if(other.kind!==formation.kind||other.location!==formation.location||other.remainingDays||other.recruitDays||other.embarkedOn||other.cargo.length||formation.cargo.length||engaged(world,other.id))return 'FORMATION_BUSY';
        formation.morale=Math.min(formation.morale,other.morale);formation.units.push(...other.units);formation.leaderId??=other.leaderId;delete world.military.formations[other.id];
      }else if(command.type==='splitFormation'){
        // Halva hären blir en egen styrka. Befälet stannar hos den första.
        if(formation.units.length<2||formation.cargo.length)return 'LIMIT_REACHED';const id=`f${world.military.nextId++}`,units=formation.units.splice(Math.ceil(formation.units.length/2));
        world.military.formations[id]={...formation,id,units,leaderId:null,route:[],cargo:[]};
      }else if(command.type==='reinforceFormation'){
        const home=formation.kind==='army'?world.military.controllers[formation.location]===player:topology.sea.get(formation.location)?.coasts.some((id)=>world.military.controllers[id]===player);if(!home)return 'MILITARY_ACCESS';
        const {missing,cost,manpower}=reinforcementQuote(formation,balance);
        if(!cost)return 'LIMIT_REACHED';if(country.treasury<cost)return 'INSUFFICIENT_FUNDS';if(country.manpower<manpower||availablePeople(world,player,scenario.balance)<manpower)return 'INSUFFICIENT_MANPOWER';country.treasury-=cost;country.ledger.recruitment+=cost;country.manpower-=manpower;world.military.manpowerSpent[player]!+=manpower;for(const item of missing){takePeople(world,scenario.balance,player,item.manpower,item.unit.id,'unit',formation.location);item.unit.strength=item.type.size;}
      }else if(command.type==='dismissFormation'){
        if(formation.cargo.length)return 'FORMATION_BUSY';country.manpower+=settleFormation(world,formation,balance,'returned',true);removeFormation(world,formation.id);
      }else if(command.type==='blockade'){
        if(formation.kind!=='fleet'||!topology.sea.has(formation.location)||!formation.units.some((unit)=>unit.type!=='transport'&&unit.strength>0))return 'INVALID_COAST';if(command.enabled&&!hasHostilities(world,player))return 'MILITARY_ACCESS';formation.blockading=command.enabled;
      }else return 'INVALID_COMMAND';
    }
  }else if(command.type==='embark'){
    const army=world.military.formations[command.armyId],fleet=world.military.formations[command.fleetId];if(!army||!fleet||army.kind!=='army'||fleet.kind!=='fleet')return 'INVALID_FORMATION';if(army.owner!==player||fleet.owner!==player)return 'NOT_OWNED';if(army.embarkedOn||army.recruitDays||army.remainingDays||fleet.remainingDays||fleet.recruitDays||engaged(world,army.id)||engaged(world,fleet.id))return 'FORMATION_BUSY';if(!topology.sea.get(fleet.location)?.coasts.includes(army.location))return 'INVALID_COAST';
    const carried=fleet.cargo.reduce((sum,id)=>sum+strength(world.military.formations[id]!),0);if(carried+strength(army)>transportCapacity(fleet,balance))return 'TRANSPORT_CAPACITY';army.embarkedOn=fleet.id;army.location=fleet.location;army.route=[];fleet.cargo.push(army.id);
  }else if(command.type==='disembark'){
    const army=world.military.formations[command.armyId],fleet=army?.embarkedOn?world.military.formations[army.embarkedOn]:null;if(!army||!fleet)return 'INVALID_FORMATION';if(army.owner!==player)return 'NOT_OWNED';if(fleet.remainingDays||engaged(world,fleet.id))return 'FORMATION_BUSY';if(!topology.sea.get(fleet.location)?.coasts.includes(command.targetId))return 'INVALID_COAST';if(!isAccessible(world,player,command.targetId))return 'MILITARY_ACCESS';fleet.cargo=fleet.cargo.filter((id)=>id!==army.id);army.embarkedOn=null;army.arrivalFrom=fleet.location;army.arrivalDate=world.date;army.location=command.targetId;army.morale=Math.max(1,army.morale-10);
  }else return 'INVALID_COMMAND';
  refreshBlockades(world,topology);world.military.revision++;world.economyRevision++;world.rngState=random.getState();return null;
}
