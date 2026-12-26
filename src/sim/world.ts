import {startingArmies,startingDevelopment,startingGood} from './startingPosition';
import {emptyCourt} from '../data/courtSchema';
import {initializeCourt} from './systems/court/succession';
import {SeededRandom} from './random';
import {politicalBasis} from './systems/governance/model';
import {goalBaselines} from './systems/goals';
import {refreshModifiers} from './systems/interior/rules';
import {initializeMarkets} from './systems/market/model';
import {initializeHouseholds} from './systems/population/people';
import {emptyInfrastructure} from '../data/civicSchema';
import {initializeTrade} from './systems/trade';
import {initializeInterior} from './systems/interior/state';
import {emptyModifiers} from '../data/interiorSchema';
import type {AtlasMap} from '../data/mapSchema';
import type {GameConfig} from '../data/schema';
import type {Scenario,World} from '../data/worldSchema';
import {economyBreakdown} from './systems/economy';
function hash(value:string){let result=0;for(const character of value)result=Math.imul(result^character.charCodeAt(0),16777619);return result>>>0;}
export function createWorld(config:GameConfig,map:AtlasMap,scenario:Scenario):World {
  const balance=scenario.balance;
  const world:World={version:11,court:emptyCourt(),goals:{},market:null,demography:{revision:0,service:{}},events:{revision:0,nextId:1,countries:{},pending:[],active:[],history:[],totals:{drawn:0,chosen:0,aiChoices:0,lapsed:0}},trade:{revision:0,baselinePopulation:1,baselineOutput:{},prices:{},output:{},demandIndex:1,history:[]},interior:{revision:0,nextId:1,countries:{},provinces:{},rebellions:{},cooldowns:{},history:[],totals:{rebellions:0,defeated:0,concessions:0,independences:0,research:0,traditions:0,conversions:0,reforms:0}},ai:{enabled:true,spectator:false,peaceOffers:[],diplomaticOffers:[],nextId:1,revision:0,lastTactical:null,countries:{},log:[],totals:{decisions:0,orders:0,failedOrders:0,failureReasons:{},bankruptcies:0},bankruptcies:{}},diplomacy:{nextId:1,revision:0,relations:{},reputation:{},exhaustion:{},rivals:{},subjects:{},homelands:{},treaties:[],missions:[],wars:{},threat:{},coalitions:{},peaceOffers:[],history:[]},military:{exercise:false,nextId:1,revision:0,technology:{},formations:{},leaders:{},blockades:{},controllers:{},forts:{},battles:{},sieges:{},reports:[],hostilities:[],manpowerSpent:{},casualties:{}},fingerprint:scenario.fingerprint,startDate:config.startDate,date:config.startDate,provinceCount:map.provinces.length,endYear:config.endYear,seed:config.seed,rngState:config.seed,paused:true,speed:1,playerId:null,economyRevision:0,ownership:{},provinces:{},countries:{},rulers:{},log:[]};
  for(const ruler of scenario.rulers.rulers)world.rulers[ruler.id]={id:ruler.id,alive:true};
  for(const country of scenario.countries){world.ai.countries[country.id]={home:null,homeSource:'none',intent:'prosper',target:null,lastDecision:null,lastWar:null,lastAction:null,politicalReason:'politicsAiWaiting'};world.ai.bankruptcies[country.id]=0;world.diplomacy.reputation[country.id]=0;world.diplomacy.exhaustion[country.id]=0;world.diplomacy.rivals[country.id]=null;const government=scenario.rulers.governments.find((item)=>item.countryId===country.id);world.countries[country.id]={republicanTradition:government?.government?.includes('republic')?balance.civic.initialRepublicanTradition:null,id:country.id,modifiers:emptyModifiers(),government:government?.government??null,rulerId:government?.rulerId??null,regentId:government?.regentId??null,heirId:government?.heirId??null,treasury:0,stability:0,prestige:0,legitimacy:50,inflation:0,loans:0,manpower:0,power:{administration:balance.initialPower,diplomacy:balance.initialPower,military:balance.initialPower},advisors:{administration:false,diplomacy:false,military:false},taxRate:'normal',bankruptMonths:0,ledger:{marketPaid:0,marketReceived:0,marketRefunded:0,marketFees:0,population:0,buildings:0,trade:0,eventReceived:0,eventPaid:0,opening:0,tax:0,production:0,administration:0,advisors:0,interest:0,development:0,loansTaken:0,loansRepaid:0,unpaidExpenses:0,recruitment:0,armyMaintenance:0,fleetMaintenance:0,fortMaintenance:0,forts:0,leaders:0,exerciseGrant:0,diplomacyReceived:0,diplomacyPaid:0,interior:0},powerLedger:{earned:{administration:0,diplomacy:0,military:0},spent:{administration:0,diplomacy:0,military:0},overflow:{administration:0,diplomacy:0,military:0}}};}
  for(const province of map.provinces)if(province.kind==='land') {
    world.ownership[province.id]=province.owner;world.military.controllers[province.id]=province.owner;world.military.forts[province.id]={level:0,garrison:0};
    const levels=balance.terrainDevelopment[province.terrain==='sea'?'unknown':province.terrain];
    const development=!province.owner?null:balance.startingWealth?startingDevelopment(province.id,{tax:levels[0],production:levels[1],manpower:levels[2]}):{tax:levels[0],production:levels[1],manpower:levels[2]};
    const choices=province.terrain==='forest'?['timber','naval-supplies']:province.terrain==='mountains'?['iron','copper','salt','precious-metals']:province.terrain==='desert'?['salt','wool','spices']:['grain','wool','horses','cloth','wine'];
    const tradeGood=!province.owner?null:(balance.startingWealth?startingGood(province.id):null)??(province.coast&&hash(province.id)%3===0?'fish':choices[hash(province.id)%choices.length]!);
    world.provinces[province.id]={households:null,buildings:[],construction:null,infrastructure:emptyInfrastructure(),id:province.id,development,tradeGood,population:development?(development.tax+development.production+development.manpower)*balance.populationPerDevelopment:null,autonomy:balance.initialAutonomy,unrest:0,source:balance.source};
  }
  initializeCourt(world,scenario,new SeededRandom((hash('court')^world.seed)>>>0));
  for(const id of Object.keys(world.countries))world.events.countries[id]={lastEvent:null,seen:{},flags:{}};
  initializeInterior(world,map,scenario);
  initializeHouseholds(world,balance);
  initializeTrade(world,balance);
  initializeMarkets(world,balance,map);
  for(const id of Object.keys(world.countries)){world.interior.countries[id]!.politics.basis=politicalBasis(world,id);refreshModifiers(world,scenario,id);}
  for(const country of Object.values(world.countries)){world.military.technology[country.id]=0;world.military.manpowerSpent[country.id]=0;world.military.casualties[country.id]=0;const value=economyBreakdown(world,country.id,balance,scenario.military);country.treasury=value.income*balance.initialTreasuryMonths;country.ledger.opening=country.treasury;country.manpower=Math.floor(value.manpowerCapacity/2);if(!value.provinceIds.length)country.power={administration:0,diplomacy:0,military:0};}
  world.diplomacy.homelands={...world.ownership};
  startingArmies(world,map,scenario);
  goalBaselines(world);
  return world;
}
