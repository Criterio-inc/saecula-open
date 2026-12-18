import {handleMarket} from './systems/market/orders';
import {goalsMonth} from './systems/goals';
import {invalidate} from './memo';
import {marketDay,marketMonth} from './systems/market/tick';
import {validMarket} from './systems/market/validate';
import {populationOrder,populationMonth,preparePopulationMonth,reconcilePopulation} from './systems/population/tick';
import {clampReadiness} from './systems/population/people';
import {validPopulation} from './systems/population/validate';
import {chooseEvent,eventsDay,expireEvents,pendingPlayerEvent,reconcileEventOwnership} from './systems/events';
import {buildProvince,civicDay,validCivic,stabilityCost,reconcileCivicOwnership} from './systems/civic';
import {tradeMonth} from './systems/trade';
import {validPhase7} from '../data/eventCatalog';
import {interiorCommands,handleInterior} from './systems/interior/commands';
import {interiorMonth,interiorDay} from './systems/interior/tick';
import {rebellionDay,closeRebellion,reconcileInteriorOwnership} from './systems/interior/rebellions';
import {validInterior} from './systems/interior/validate';
import {proposePeace,respondToOffer} from '../ai/offers';
import {aiDay} from '../ai/controller';
import {validAi} from '../ai/validate';
import type {GameOrder} from '../ai/context';
import {diplomacyCommands,handleDiplomacy} from './systems/diplomacy/commands';
import {diplomacyDay} from './systems/diplomacy/tick';
import {validDiplomacy} from './systems/diplomacy/validate';
import type {AtlasMap} from '../data/mapSchema';
import {topologyFor,type MilitaryTopology} from './systems/military/topology';
import {militaryCommands,handleMilitary} from './systems/military/commands';
import {militaryDay} from './systems/military/tick';
import {validMilitary} from './systems/military/validate';
import type {World,Scenario} from '../data/worldSchema';
import type {SimCommand,SimResponse} from './protocol';
import {nextDay,ageRange} from './calendar';
import {SeededRandom} from './random';
import {monthlyEconomy,developmentQuote,ledgerTreasury} from './systems/economy';
type ErrorCode=Extract<SimResponse,{type:'error'}>['code'];
export class WorldSession {
  private random:SeededRandom;
  private topology:MilitaryTopology|undefined;
  constructor(public world:World,public readonly scenario:Scenario,map?:AtlasMap){this.random=new SeededRandom(world.rngState);if(map)this.topology=topologyFor(map);}
  get navigation(){return this.topology?Object.fromEntries([...this.topology.sea.values()].map(({geometry:_geometry,...node})=>[node.id,node])):undefined;}
  handle(command:SimCommand):ErrorCode|null {invalidate();const result=this.applyCommand(command);invalidate();if(!result){reconcileCivicOwnership(this.world);reconcileInteriorOwnership(this.world,this.scenario);reconcileEventOwnership(this.world);reconcilePopulation(this.world);clampReadiness(this.world,this.scenario.balance);}return result;}
  private applyCommand(command:SimCommand):ErrorCode|null {
    const world=this.world,balance=this.scenario.balance;
    if(command.type.startsWith('market')){if(!this.topology)return 'NOT_INITIALIZED';return handleMarket(world,this.scenario,this.topology,command,world.playerId);}
    if(command.type==='populationAid')return populationOrder(world,balance,command.provinceId,{kind:'aid'});
    if(command.type==='populationTraining')return populationOrder(world,balance,command.provinceId,{kind:'training',from:command.from,to:command.to});
    if(command.type==='buildProvince')return buildProvince(world,command.provinceId,command.kind,balance);
    if(command.type==='chooseEvent'){if(!world.playerId)return 'NO_PLAYER';return chooseEvent(world,this.scenario,world.playerId,command.instanceId,command.optionId);}
    if(interiorCommands.has(command.type))return handleInterior(world,this.scenario,command);
    if(command.type==='respondAiOffer'){if(!this.topology)return 'NOT_INITIALIZED';return respondToOffer(world,this.scenario,this.topology,command);}
    if(command.type==='setAiMode'){world.ai.enabled=command.enabled;world.ai.spectator=command.spectator;world.ai.revision++;return null;}
    if(command.type==='timeControl'){if(command.paused===false&&pendingPlayerEvent(world))return 'EVENT_PENDING';if(command.paused===false&&!world.playerId)return 'NO_PLAYER';if(command.paused===false&&world.date>=`${world.endYear}-12-31`)return 'LIMIT_REACHED';if(command.paused!==undefined)world.paused=command.paused;if(command.speed)world.speed=command.speed;return null;}
    if(command.type==='advanceDays'){if(pendingPlayerEvent(world))return 'EVENT_PENDING';this.advance(command.days,true);return null;}
    if(command.type==='restore'){
      const incoming=command.world;
      if(incoming.fingerprint!==world.fingerprint||incoming.startDate!==world.startDate||incoming.seed!==world.seed||incoming.endYear!==world.endYear||incoming.provinceCount!==world.provinceCount||incoming.date<world.startDate||incoming.date>`${world.endYear}-12-31`)return 'INVALID_SAVE';
      const exactKeys=(a:object,b:object)=>Object.keys(a).sort().join('|')===Object.keys(b).sort().join('|');
      if(!exactKeys(incoming.countries,world.countries)||!exactKeys(incoming.provinces,world.provinces)||!exactKeys(incoming.rulers,world.rulers)||!exactKeys(incoming.ownership,world.ownership))return 'INVALID_SAVE';
      if(Object.entries(incoming.countries).some(([id,item])=>item.id!==id)||Object.entries(incoming.provinces).some(([id,item])=>item.id!==id||item.tradeGood!==null&&!balance.goods.some((good)=>good.id===item.tradeGood))||Object.entries(incoming.rulers).some(([id,item])=>item.id!==id))return 'INVALID_SAVE';
      if(Object.values(incoming.ownership).some((id)=>id!==null&&!incoming.countries[id])||Object.values(incoming.countries).some((country)=>country.treasury!==ledgerTreasury(country)||country.loans>balance.maximumLoans||Object.values(country.power).some((value)=>value>balance.powerCap)||(country.rulerId!==null&&!incoming.rulers[country.rulerId])||(country.regentId!==null&&!incoming.rulers[country.regentId])||(country.heirId!==null&&!incoming.rulers[country.heirId]))||incoming.playerId!==null&&!incoming.countries[incoming.playerId])return 'INVALID_SAVE';
      if(!validMarket(incoming,this.scenario,this.topology,world.market)||!validPopulation(incoming,this.scenario)||!validCivic(incoming,balance)||!validPhase7(incoming,this.scenario,world.trade)||!validInterior(incoming,this.scenario)||this.topology&&(!validMilitary(incoming,this.scenario,this.topology)||!validDiplomacy(incoming,this.scenario,this.topology)||!validAi(incoming,this.scenario)))return 'INVALID_SAVE';
      this.world=structuredClone(incoming);this.world.paused=true;this.random=new SeededRandom(incoming.rngState);return null;
    }
    if(diplomacyCommands.has(command.type)){if(!this.topology)return 'NOT_INITIALIZED';const result=handleDiplomacy(world,this.scenario,this.topology,command);if(!result)for(const r of Object.values(world.interior.rebellions))if(!r.ended&&world.ownership[r.provinceId]!==r.countryId)closeRebellion(world,this.scenario,r.id,false);return result;}
    if(militaryCommands.has(command.type)){if(!this.topology)return 'NOT_INITIALIZED';return handleMilitary(world,this.scenario,this.topology,this.random,command);}
    if(command.type==='chooseCountry'){if(!world.countries[command.countryId]||!Object.values(world.ownership).includes(command.countryId))return 'INVALID_OWNER';world.playerId=command.countryId;return null;}
    if(command.type==='setOwner'){invalidate();if(!(command.provinceId in world.ownership))return 'INVALID_PROVINCE';if(command.owner!==null&&!world.countries[command.owner])return 'INVALID_OWNER';world.ownership[command.provinceId]=command.owner;world.military.controllers[command.provinceId]=command.owner;world.military.revision++;world.economyRevision++;return null;}
    if(command.type==='inspect'||command.type==='initialize')return null;
    const country=world.playerId?world.countries[world.playerId]:undefined;if(!country)return 'NO_PLAYER';
    if(command.type==='setTaxRate'){country.taxRate=command.rate;}
    else if(command.type==='advisor'){country.advisors[command.kind]=command.hire;}
    else if(command.type==='loan') {
      if(command.action==='take'){if(country.loans>=balance.maximumLoans)return 'LIMIT_REACHED';country.loans++;country.treasury+=balance.loanPrincipal;country.ledger.loansTaken+=balance.loanPrincipal;}
      else {if(!country.loans)return 'LIMIT_REACHED';if(country.treasury<balance.loanPrincipal)return 'INSUFFICIENT_FUNDS';country.treasury-=balance.loanPrincipal;country.loans--;country.ledger.loansRepaid+=balance.loanPrincipal;}
    }
    else if(command.type==='raiseStability'){if(country.stability>=3)return 'LIMIT_REACHED';const cost=stabilityCost(country,balance);if(country.power.administration<cost)return 'INSUFFICIENT_POWER';country.power.administration-=cost;country.powerLedger.spent.administration+=cost;country.stability++;}
    else if(command.type==='developProvince') {
      const province=world.provinces[command.provinceId];if(!province)return 'INVALID_PROVINCE';if(world.ownership[province.id]!==country.id)return 'NOT_OWNED';if(!province.development)return 'INVALID_PROVINCE';
      const {cost,power,error}=developmentQuote(world,country.id,province.id,command.kind,balance);if(error)return error;
      country.treasury-=cost;country.ledger.development+=cost;country.power[power]-=balance.developmentPowerCost;country.powerLedger.spent[power]+=balance.developmentPowerCost;province.development[command.kind]++;
    }
    else return 'INVALID_COMMAND';
    world.economyRevision++;return null;
  }
  issueAs(actor:string,command:GameOrder):ErrorCode|null {
    if(['loadCampaign','initialize','inspect','restore','advanceDays','timeControl','chooseCountry','setOwner','beginExercise','setAiMode','respondAiOffer'].includes(command.type))return 'INVALID_COMMAND';
    if(!this.world.countries[actor])return 'INVALID_OWNER';
    const closingExpense=command.type==='dismissFormation'||command.type==='advisor'&&!command.hire||command.type==='loan'&&command.action==='repay'||command.type==='offerPeace';
    if(!Object.values(this.world.ownership).includes(actor)&&!closingExpense)return 'INVALID_OWNER';
    const previous=this.world.playerId;if(command.type.startsWith('market')&&this.topology)return handleMarket(this.world,this.scenario,this.topology,command as SimCommand,actor,this.world.ai.spectator?null:previous);if(previous&&previous!==actor&&!this.world.ai.spectator){if(command.type==='offerPeace'){const w=this.world.diplomacy.wars[command.warId];if(w&&[w.attacker,w.defender].includes(previous))return proposePeace(this.world,this.scenario,actor,previous,command);}if(command.type==='diplomaticAction'&&command.targetId===previous&&this.topology){try{this.world.playerId=actor;return handleDiplomacy(this.world,this.scenario,this.topology,command,previous);}finally{this.world.playerId=previous;}}}
    try{this.world.playerId=actor;return this.handle(command);}finally{this.world.playerId=previous;}
  }
  advance(days:number,stopForPlayerEvent=false){
    const world=this.world,balance=this.scenario.balance;
    // Spelklockan stannar samma dag som spelaren får krig förklarat mot sig eller ett uppror bryter ut i riket.
    const alarms=()=>{const me=world.playerId;if(!me||world.ai.spectator)return '';return [...Object.values(world.diplomacy.wars).filter((w)=>w.defenders.includes(me)).map((w)=>w.id),...Object.values(world.interior.rebellions).filter((r)=>r.countryId===me&&!r.ended).map((r)=>r.id)].sort().join(',');};
    for(let i=0;i<days;i++) {
      const alarmed=stopForPlayerEvent?alarms():'';
      if(world.date>=`${world.endYear}-12-31`){world.paused=true;break;}
      world.date=nextDay(world.date);
      invalidate();
      civicDay(world,balance);
      invalidate();
      if(this.topology)marketDay(world,this.scenario,this.topology);
      expireEvents(world,this.scenario);
      invalidate();
      if(this.topology&&Object.keys(world.military.formations).length)militaryDay(world,this.scenario,this.topology,this.random);
      invalidate();
      if(this.topology)rebellionDay(world,this.scenario,this.topology);
      invalidate();
      if(this.topology)diplomacyDay(world,this.scenario,this.topology);
      invalidate();
      interiorDay(world,this.scenario);
      for(const country of Object.values(world.countries))if(country.regentId&&country.rulerId){const person=this.scenario.rulers.rulers.find((ruler)=>ruler.id===country.rulerId);const age=person?ageRange(world.date,person.birthDate,person.birthYear):null;if(age&&age[0]>=balance.adultAge)country.regentId=null;}
      if(world.date.endsWith('-01')){
        invalidate();
        marketMonth(world,this.scenario,this.topology);
        const populationQuotes=preparePopulationMonth(world,balance);
        invalidate();
        monthlyEconomy(world,balance,this.scenario.military,!world.military.exercise);
        invalidate();
        populationMonth(world,balance,populationQuotes);
        invalidate();
        interiorMonth(world,this.scenario,this.random);
        invalidate();
        if(!world.market||world.military.exercise)tradeMonth(world,balance);
        invalidate();
        goalsMonth(world,this.scenario);
        invalidate();
        const activeCountries=new Set(Object.values(world.ownership));
        for(const country of Object.values(world.countries))if(activeCountries.has(country.id))for(const kind of ['administration','diplomacy','military'] as const){const gain=balance.powerBase+balance.initialSkills[kind]+(country.advisors[kind]?balance.advisorPower:0);country.powerLedger.earned[kind]+=gain;country.powerLedger.overflow[kind]+=Math.max(0,country.power[kind]+gain-balance.powerCap);country.power[kind]=Math.min(balance.powerCap,country.power[kind]+gain);}
        for(const person of this.scenario.rulers.rulers){const living=world.rulers[person.id];if(!living?.alive)continue;const age=ageRange(world.date,person.birthDate,person.birthYear);const risk=!age?balance.monthlyMortality.unknownAge:age[0]<40?balance.monthlyMortality.under40:age[0]<60?balance.monthlyMortality.under60:age[0]<75?balance.monthlyMortality.under75:balance.monthlyMortality.older;
          if(this.random.next()<risk){living.alive=false;for(const country of Object.values(world.countries)){if(country.rulerId===person.id){const heir=country.heirId&&world.rulers[country.heirId]?.alive?country.heirId:null;country.rulerId=heir;country.heirId=null;if(!heir)country.legitimacy=Math.max(0,country.legitimacy-10);}if(country.regentId===person.id)country.regentId=null;if(country.heirId===person.id)country.heirId=null;}world.log.push({date:world.date,type:'rulerDeath',countryId:null,rulerId:person.id});}
        }
        world.rngState=this.random.getState();world.log=world.log.slice(-50);
      }
      world.rngState=this.random.getState();
      invalidate();
      if(this.topology)aiDay(world,this.scenario,this.topology,(actor,command)=>this.issueAs(actor,command));
      invalidate();
      eventsDay(world,this.scenario,this.random,this.topology?.map);reconcileCivicOwnership(world);world.rngState=this.random.getState();
      reconcilePopulation(world);clampReadiness(world,balance);
      if(stopForPlayerEvent&&pendingPlayerEvent(world))break;
      if(stopForPlayerEvent&&alarms().split(',').some((id)=>id&&!alarmed.split(',').includes(id))){world.paused=true;break;}
    }
    if(world.date>=`${world.endYear}-12-31`)world.paused=true;
  }
}
