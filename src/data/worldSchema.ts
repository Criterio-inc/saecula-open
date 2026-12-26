import {marketBalanceSchema,marketStateSchema} from './marketSchema';
import {goalCatalogSchema,goalStateSchema} from './goalSchema';
import {populationBalanceSchema,populationProvinceSchema,demographySchema} from './populationSchema';
import {civicBalanceSchema,buildingKindSchema,constructionSchema,infrastructureSchema} from './civicSchema';
import {eventsCatalogSchema,eventsStateSchema,tradeBalanceSchema,tradeStateSchema} from './eventSchema';
import {interiorStateSchema,interiorBalanceSchema,knowledgeSchema,identitySchema,modifiersSchema} from './interiorSchema';
import {aiStateSchema,aiBalanceSchema} from './aiSchema';
import {z} from 'zod';
import {diplomacyStateSchema,diplomacyBalanceSchema} from './diplomacySchema';
import {militaryBalanceSchema,militaryStateSchema} from './militarySchema';
import {gameplayGovernmentSchema,rulerCatalogSchema} from './rulerSchema';
import {courtStateSchema,emptyCourt,livingPersonSchema} from './courtSchema';
import {countrySchema} from './countrySchema';
import {validDate} from '../sim/calendar';
const nonnegative=z.number().int().nonnegative(),money=z.number().int().nonnegative().safe();
export const skillSchema=z.strictObject({administration:nonnegative.max(6),diplomacy:nonnegative.max(6),military:nonnegative.max(6)});
const development=z.strictObject({tax:nonnegative,production:nonnegative,manpower:nonnegative});
export const balanceSchema=z.strictObject({
  /** Rika och fattiga trakter från dag ett. Saknas i kampanjer från 0.4 och äldre. */
  startingWealth:z.boolean().default(false),
  market:marketBalanceSchema,population:populationBalanceSchema,civic:civicBalanceSchema,
  trade:tradeBalanceSchema,version:z.literal(1),source:z.string(),confidence:z.literal('låg'),speedDaysPerSecond:z.tuple([z.number().positive(),z.number().positive(),z.number().positive(),z.number().positive(),z.number().positive()]),
  initialSkills:skillSchema,adultAge:nonnegative.positive(),powerBase:nonnegative,powerCap:nonnegative,initialPower:nonnegative,advisorPower:nonnegative,advisorSalary:money,
  taxPerLevel:money,productionPerLevel:z.number().nonnegative(),administrationBase:money,administrationPerProvince:money,initialTreasuryMonths:nonnegative,
  developmentCoinFactor:money,developmentPowerCost:nonnegative,stabilityPowerCost:nonnegative,stabilityTaxFactor:z.number().nonnegative(),initialAutonomy:z.number().min(0).max(100),
  taxRates:z.strictObject({low:z.number().positive(),normal:z.number().positive(),high:z.number().positive()}),taxUnrestPerMonth:z.strictObject({low:z.number(),normal:z.number(),high:z.number()}),
  loanPrincipal:money.positive(),loanMonthlyInterest:z.number().nonnegative(),maximumLoans:nonnegative,
  manpowerPerLevel:nonnegative,manpowerRecovery:z.number().min(0).max(1),populationPerDevelopment:nonnegative,annualPopulationGrowth:z.number().min(0).max(1),
  monthlyMortality:z.strictObject({unknownAge:z.number().min(0).max(1),under40:z.number().min(0).max(1),under60:z.number().min(0).max(1),under75:z.number().min(0).max(1),older:z.number().min(0).max(1)}),
  terrainDevelopment:z.strictObject({plains:z.tuple([nonnegative,nonnegative,nonnegative]),forest:z.tuple([nonnegative,nonnegative,nonnegative]),mountains:z.tuple([nonnegative,nonnegative,nonnegative]),desert:z.tuple([nonnegative,nonnegative,nonnegative]),unknown:z.tuple([nonnegative,nonnegative,nonnegative])}),
  goods:z.array(z.strictObject({id:z.string(),name:z.strictObject({sv:z.string(),en:z.string()}),price:money.positive()})).min(1),
});
export const provinceStateSchema=z.strictObject({households:populationProvinceSchema.nullable(),buildings:z.array(buildingKindSchema).max(3),construction:constructionSchema,infrastructure:infrastructureSchema,id:z.string(),development:development.nullable(),tradeGood:z.string().nullable(),population:nonnegative.nullable(),autonomy:z.number().min(0).max(100),unrest:z.number().min(0).max(100),source:z.string()});
export const countryStateSchema=z.strictObject({
  republicanTradition:z.number().min(0).max(100).nullable(),id:z.string(),modifiers:modifiersSchema,government:gameplayGovernmentSchema.nullable(),rulerId:z.string().nullable(),regentId:z.string().nullable(),heirId:z.string().nullable(),treasury:money,stability:z.number().int().min(-3).max(3),prestige:z.number().min(-100).max(100),legitimacy:z.number().min(0).max(100),inflation:z.number().min(0).max(100),loans:nonnegative,
  manpower:nonnegative,power:z.strictObject({administration:nonnegative,diplomacy:nonnegative,military:nonnegative}),advisors:z.strictObject({administration:z.boolean(),diplomacy:z.boolean(),military:z.boolean()}),taxRate:z.enum(['low','normal','high']),bankruptMonths:nonnegative,
  ledger:z.strictObject({marketPaid:money,marketReceived:money,marketRefunded:money,marketFees:money,population:money,buildings:money,trade:money,eventReceived:money,eventPaid:money,opening:money,tax:money,production:money,administration:money,advisors:money,interest:money,development:money,loansTaken:money,loansRepaid:money,unpaidExpenses:money,recruitment:money,armyMaintenance:money,fleetMaintenance:money,fortMaintenance:money,forts:money,leaders:money,exerciseGrant:money,diplomacyReceived:money,diplomacyPaid:money,interior:money}),
  powerLedger:z.strictObject({earned:z.strictObject({administration:nonnegative,diplomacy:nonnegative,military:nonnegative}),spent:z.strictObject({administration:nonnegative,diplomacy:nonnegative,military:nonnegative}),overflow:z.strictObject({administration:nonnegative,diplomacy:nonnegative,military:nonnegative})}),
});
export const worldSchema=z.strictObject({version:z.literal(11),goals:z.record(z.string(),goalStateSchema).default({}),market:marketStateSchema.nullable(),demography:demographySchema,events:eventsStateSchema,trade:tradeStateSchema,interior:interiorStateSchema,ai:aiStateSchema,diplomacy:diplomacyStateSchema,military:militaryStateSchema,fingerprint:z.string(),startDate:z.string().refine(validDate),date:z.string().refine(validDate),provinceCount:nonnegative,endYear:z.number().int(),seed:nonnegative,rngState:nonnegative.max(0xffffffff),paused:z.boolean(),speed:z.number().int().min(1).max(5),playerId:z.string().nullable(),economyRevision:nonnegative,ownership:z.record(z.string(),z.string().nullable()),provinces:z.record(z.string(),provinceStateSchema),countries:z.record(z.string(),countryStateSchema),rulers:z.record(z.string(),z.strictObject({id:z.string(),alive:z.boolean(),person:livingPersonSchema.optional()})),court:courtStateSchema.default(emptyCourt),log:z.array(z.strictObject({date:z.string(),type:z.enum(['rulerDeath','bankruptcy','accession','unionEnds']),countryId:z.string().nullable(),rulerId:z.string().nullable()})).max(200)});
export const scenarioSchema=z.strictObject({goals:goalCatalogSchema,events:eventsCatalogSchema,interior:interiorBalanceSchema,knowledge:knowledgeSchema,identity:identitySchema,countries:z.array(countrySchema),rulers:rulerCatalogSchema,balance:balanceSchema,military:militaryBalanceSchema,diplomacy:diplomacyBalanceSchema,ai:aiBalanceSchema,fingerprint:z.string().min(1)});
export type Balance=z.infer<typeof balanceSchema>;
export type World=z.infer<typeof worldSchema>;
export type CountryState=z.infer<typeof countryStateSchema>;
export type ProvinceState=z.infer<typeof provinceStateSchema>;
export type Scenario=z.infer<typeof scenarioSchema>;
export type PowerKind=keyof CountryState['power'];
