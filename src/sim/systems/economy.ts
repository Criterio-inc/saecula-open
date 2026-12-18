import {marketIncome} from './market/model';
import {workforceFactor} from './population/people';
import {provinceTrade} from './trade';
import type {DiplomacyBalance} from '../../data/diplomacySchema';
import {monthlyTransfers} from './diplomacy/rules';
import type {MilitaryBalance} from '../../data/militarySchema';
import {militaryMaintenance,allMilitaryMaintenance} from './military/rules';
import type {Balance,CountryState,World,ProvinceState} from '../../data/worldSchema';
export function provinceLocalFactor(province:ProvinceState):number{return (1-province.autonomy/100)*Math.max(0.1,1-province.unrest/100);}
export function provinceIncome(province:ProvinceState,country:CountryState,balance:Balance,factor=1,prices?:Record<string,number>) {
  if(!province.development)return {tax:0,production:0,quantity:0,price:0};
  const local=provinceLocalFactor(province)*factor;
  const tax=Math.round(province.development.tax*balance.taxPerLevel*balance.taxRates[country.taxRate]*(1+country.stability*balance.stabilityTaxFactor)*local*Math.max(.1,1+country.modifiers.tax)*(1+province.infrastructure.tax));
  const quantity=province.development.production*balance.productionPerLevel;
  const price=(province.tradeGood?prices?.[province.tradeGood]:undefined)??balance.goods.find((good)=>good.id===province.tradeGood)?.price??0;
  const production=Math.round(quantity*price*local*(country.bankruptMonths?0.5:1)*Math.max(.1,1+country.modifiers.production)*(1+province.infrastructure.production)*workforceFactor(province,balance));
  return {tax,production,quantity,price};
}
export function economyBreakdown(world:World,countryId:string,balance:Balance,military?:MilitaryBalance,quotedUpkeep?:{army:number;fleet:number;fort:number},diplomacy?:DiplomacyBalance) {
  const country=world.countries[countryId];
  if(!country)return {marketImports:0,marketFreight:0,trade:0,diplomacyIncoming:0,diplomacyOutgoing:0,tax:0,production:0,income:0,administration:0,advisors:0,interest:0,armyMaintenance:0,fleetMaintenance:0,fortMaintenance:0,expenses:0,net:0,manpowerCapacity:0,provinceIds:[] as string[]};
  const provinceIds=Object.keys(world.provinces).filter((id)=>world.ownership[id]===countryId);
  let tax=0,production=0,trade=0,manpowerCapacity=0,availableManpower=0;
  for(const id of provinceIds){const province=world.provinces[id]!;if(world.military.controllers[id]===countryId)for(const g of province.households?.groups??[])availableManpower+=Math.max(0,Math.floor(g.count*balance.population.eligibleShare)-g.inService);const value=provinceIncome(province,country,balance,(world.military.controllers[id]===countryId?1:.25)*(world.military.blockades[id]?.length?.5:1),world.trade.prices);tax+=value.tax;production+=value.production;trade+=provinceTrade(world,province,country,balance,value.production);manpowerCapacity+=(province.development?.manpower??0)*balance.manpowerPerLevel*(1+country.modifiers.manpower);}
  const market=world.market&&!world.military.exercise?marketIncome(world,balance,countryId):null;if(market){production=market.production;trade=market.exports;}
  const marketImports=market?.imports??0,marketFreight=market?.fees??0;
  const administration=provinceIds.length?Math.round((balance.administrationBase+provinceIds.length*balance.administrationPerProvince)*Math.max(.25,1-country.modifiers.administration)):0;
  const advisors=Object.values(country.advisors).filter(Boolean).length*balance.advisorSalary;
  const interest=Math.round(country.loans*balance.loanPrincipal*balance.loanMonthlyInterest);
  const upkeep=quotedUpkeep??(military?militaryMaintenance(world,countryId,military):{army:0,fleet:0,fort:0});const armyMaintenance=upkeep.army,fleetMaintenance=upkeep.fleet,fortMaintenance=upkeep.fort;
  const transfers=diplomacy?monthlyTransfers(world,balance,diplomacy):null,diplomacyIncoming=transfers?.incoming[countryId]??0,diplomacyOutgoing=transfers?.outgoing[countryId]??0;
  const income=tax+production+trade+diplomacyIncoming,expenses=marketImports+marketFreight+diplomacyOutgoing+administration+advisors+interest+armyMaintenance+fleetMaintenance+fortMaintenance;
  return {marketImports,marketFreight,trade,diplomacyIncoming,diplomacyOutgoing,tax,production,income,administration,advisors,interest,armyMaintenance,fleetMaintenance,fortMaintenance,expenses,net:income-expenses,manpowerCapacity:Math.min(Math.floor(manpowerCapacity),availableManpower),provinceIds};
}
export function monthlyEconomy(world:World,balance:Balance,military?:MilitaryBalance,interiorHandlesUnrest=false) {
  const costs=military?allMilitaryMaintenance(world,military):{};
  for(const country of Object.values(world.countries)) {
    const value=economyBreakdown(world,country.id,balance,military,costs[country.id]??{army:0,fleet:0,fort:0});if(!value.provinceIds.length&&!value.expenses)continue;
    const physical=world.market&&!world.military.exercise;
    let cash=country.treasury+(physical?value.tax-(value.expenses-value.marketImports-value.marketFreight):value.net);let newBankruptcy=false;
    if(!physical){country.ledger.trade+=value.trade;country.ledger.production+=value.production;}country.ledger.tax+=value.tax;country.ledger.administration+=value.administration;country.ledger.advisors+=value.advisors;country.ledger.interest+=value.interest;country.ledger.armyMaintenance+=value.armyMaintenance;country.ledger.fleetMaintenance+=value.fleetMaintenance;country.ledger.fortMaintenance+=value.fortMaintenance;
    while(cash<0&&country.loans<balance.maximumLoans){country.loans++;cash+=balance.loanPrincipal;country.ledger.loansTaken+=balance.loanPrincipal;}
    if(cash<0){country.ledger.unpaidExpenses+=-cash;country.loans=0;country.stability=-3;country.legitimacy=Math.max(0,country.legitimacy-20);country.inflation=Math.min(100,country.inflation+5);country.bankruptMonths=12;newBankruptcy=true;world.ai.totals.bankruptcies++;world.ai.bankruptcies[country.id]!++;cash=0;world.log.push({date:world.date,type:'bankruptcy',countryId:country.id,rulerId:null});}
    country.treasury=cash;country.manpower=Math.min(value.manpowerCapacity,country.manpower+Math.ceil(value.manpowerCapacity*balance.manpowerRecovery));
    if(country.bankruptMonths>0&&!newBankruptcy)country.bankruptMonths--;
    if(!interiorHandlesUnrest)for(const id of value.provinceIds){const province=world.provinces[id]!;province.unrest=Math.round(Math.min(100,Math.max(0,province.unrest+balance.taxUnrestPerMonth[country.taxRate]))*100)/100;}
  }
  world.economyRevision++;world.log=world.log.slice(-50);
}
export function developmentCost(province:ProvinceState,country:CountryState,balance:Balance):number {if(!province.development)return 0;return Math.round((province.development.tax+province.development.production+province.development.manpower+1)*balance.developmentCoinFactor*(1+country.inflation/100)*Math.max(.5,1-country.modifiers.development));}
export function developmentQuote(world:World,actor:string|null,provinceId:string,kind:'tax'|'production'|'manpower',balance:Balance){
 const c=actor?world.countries[actor]:null,p=world.provinces[provinceId],power=kind==='tax'?'administration':kind==='production'?'diplomacy':'military',cost=c&&p?developmentCost(p,c,balance):0;
 const error=!c?'NO_PLAYER':!p||!p.development?'INVALID_PROVINCE':world.ownership[provinceId]!==actor?'NOT_OWNED':c.treasury<cost?'INSUFFICIENT_FUNDS':c.power[power]<balance.developmentPowerCost?'INSUFFICIENT_POWER':null;
 return {cost,power,error} as const;
}
export function ledgerTreasury(country:CountryState):number {const l=country.ledger;return l.marketReceived+l.marketRefunded-l.marketPaid-l.marketFees+l.trade-l.population+l.eventReceived-l.eventPaid+l.opening+l.exerciseGrant+l.diplomacyReceived-l.diplomacyPaid+l.tax+l.production+l.loansTaken-l.administration-l.advisors-l.interest-l.development-l.loansRepaid+l.unpaidExpenses-l.recruitment-l.armyMaintenance-l.fleetMaintenance-l.fortMaintenance-l.forts-l.leaders-l.interior-l.buildings;}

/** Read-only quote using the same economy calculation as the paid command's result. */
export function developmentPreview(world:World,actor:string|null,provinceId:string,kind:'tax'|'production'|'manpower',balance:Balance,military:MilitaryBalance,diplomacy:DiplomacyBalance){
 const quote=developmentQuote(world,actor,provinceId,kind,balance),province=world.provinces[provinceId];
 if(!actor||!province?.development)return {...quote,monthlyNetChange:0,manpowerCapacityChange:0};
 const before=economyBreakdown(world,actor,balance,military,undefined,diplomacy);
 const afterWorld={...world,provinces:{...world.provinces,[provinceId]:{...province,development:{...province.development,[kind]:province.development[kind]+1}}}};
 const after=economyBreakdown(afterWorld,actor,balance,military,undefined,diplomacy);
 return {...quote,monthlyNetChange:after.net-before.net,manpowerCapacityChange:after.manpowerCapacity-before.manpowerCapacity};
}
