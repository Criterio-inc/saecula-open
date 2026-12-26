import {z} from 'zod';
import {validDate} from '../sim/calendar';
const count=z.number().int().nonnegative(),positive=count.positive();
export const unitKindSchema=z.enum(['infantry','cavalry','artillery','mercenaries','levy','galley','light-ship','heavy-ship','transport']);
export const militaryBalanceSchema=z.strictObject({
  /** Ett regemente per så många landskap står under vapen när spelet börjar. 0 = inga härar från start. */
  startingArmyProvinces:z.number().int().nonnegative().default(0),
  version:z.literal(1),source:z.string(),confidence:z.literal('låg'),
  units:z.array(z.strictObject({id:unitKindSchema,domain:z.enum(['army','fleet']),size:positive,manpower:count,cost:positive,maintenance:count,recruitDays:positive,fire:z.number().nonnegative(),shock:z.number().nonnegative(),transport:count})),
  landKmPerDay:z.number().positive(),seaKmPerDay:z.number().positive(),terrainDays:z.strictObject({plains:z.number().positive(),forest:z.number().positive(),mountains:z.number().positive(),desert:z.number().positive(),unknown:z.number().positive()}),
  straitDays:positive,supplyBase:positive,supplyPerDevelopment:count,supplyTerrain:z.strictObject({plains:z.number().positive(),forest:z.number().positive(),mountains:z.number().positive(),desert:z.number().positive(),unknown:z.number().positive()}),attritionRate:z.number().min(0).max(1),attritionCap:z.number().min(0).max(1),
  moraleMax:positive.max(100),moraleRecovery:z.number().positive(),combatDamage:z.number().positive(),combatMoraleBase:z.number().positive(),combatMoraleLoss:z.number().positive(),combatPhaseDays:positive,combatMaxDays:positive.max(180),terrainDefense:z.number().nonnegative(),riverPenalty:z.number().nonnegative(),straitPenalty:z.number().nonnegative(),leaderBonus:z.number().nonnegative(),technologyBonus:z.number().nonnegative(),
  fortCost:positive,fortGarrison:positive,fortMaximum:positive.max(3),fortMaintenance:count,siegeTarget:positive,siegeDailyLoss:z.number().min(0).max(1),siegeUnblockedPenalty:count,leaderCost:positive,leaderPower:positive,reportLimit:positive.max(100),exerciseTreasury:positive,exerciseManpower:positive,
}).superRefine((balance,context)=>{if(new Set(balance.units.map((unit)=>unit.id)).size!==9||balance.units.length!==9)context.addIssue({code:'custom',message:'Exactly one of each military unit type is required'});for(const unit of balance.units){const army=['infantry','cavalry','artillery','mercenaries','levy'].includes(unit.id);if((unit.domain==='army')!==army)context.addIssue({code:'custom',message:'Unit domain mismatch'});}});
export const militaryUnitSchema=z.strictObject({id:z.string(),type:unitKindSchema,strength:count});
export const formationSchema=z.strictObject({id:z.string(),owner:z.string(),kind:z.enum(['army','fleet']),location:z.string(),units:z.array(militaryUnitSchema).min(1),morale:z.number().min(0).max(100),leaderId:z.string().nullable(),recruitDays:count,route:z.array(z.string()).max(580),remainingDays:count,arrivalFrom:z.string().nullable(),arrivalDate:z.string().refine(validDate).nullable(),retreating:z.boolean(),embarkedOn:z.string().nullable(),cargo:z.array(z.string()),blockading:z.boolean()});
export const leaderSchema=z.strictObject({id:z.string(),owner:z.string(),kind:z.enum(['army','fleet']),number:positive,fire:count.max(4),shock:count.max(4),maneuver:count.max(4),siege:count.max(4),source:z.string()});
const roundSchema=z.strictObject({day:positive,phase:z.enum(['fire','shock']),attackerRoll:z.number().min(0).max(1),defenderRoll:z.number().min(0).max(1),attackerLoss:count,defenderLoss:count});
export const battleSchema=z.strictObject({id:z.string(),location:z.string(),kind:z.enum(['army','fleet']),attacker:z.string(),defender:z.string(),attackerIds:z.array(z.string()).min(1),defenderIds:z.array(z.string()).min(1),started:z.string().refine(validDate),days:count,attackerInitial:count,defenderInitial:count,attackerLoss:count,defenderLoss:count,river:z.boolean(),strait:z.boolean(),rounds:z.array(roundSchema).max(180)});
export const reportSchema=z.strictObject({id:z.string(),kind:z.enum(['army','fleet','siege']),location:z.string(),started:z.string().refine(validDate),ended:z.string().refine(validDate),attacker:z.string(),defender:z.string(),winner:z.string().nullable(),days:count,attackerInitial:count,defenderInitial:count,attackerLoss:count,defenderLoss:count,river:z.boolean(),strait:z.boolean(),rounds:z.array(roundSchema).max(180)});
export const siegeSchema=z.strictObject({provinceId:z.string(),attacker:z.string(),defender:z.string(),started:z.string().refine(validDate),days:count,progress:count,initialGarrison:count,attackerInitial:count,attackerLoss:count});
export const militaryStateSchema=z.strictObject({exercise:z.boolean(),nextId:positive,revision:count,technology:z.record(z.string(),count.max(100)),formations:z.record(z.string(),formationSchema),leaders:z.record(z.string(),leaderSchema),blockades:z.record(z.string(),z.array(z.string())),controllers:z.record(z.string(),z.string().nullable()),forts:z.record(z.string(),z.strictObject({level:count.max(3),garrison:count})),battles:z.record(z.string(),battleSchema),sieges:z.record(z.string(),siegeSchema),reports:z.array(reportSchema).max(100),hostilities:z.array(z.tuple([z.string(),z.string()])),manpowerSpent:z.record(z.string(),count),casualties:z.record(z.string(),count)});
export type MilitaryBalance=z.infer<typeof militaryBalanceSchema>;
export type MilitaryState=z.infer<typeof militaryStateSchema>;
export type Formation=z.infer<typeof formationSchema>;
export type Battle=z.infer<typeof battleSchema>;
export type UnitKind=z.infer<typeof unitKindSchema>;

export const navigationSchema=z.record(z.string(),z.strictObject({id:z.string(),zoneId:z.string(),basin:count,part:count,center:z.tuple([z.number().finite(),z.number().finite()]),neighbors:z.array(z.string()),coasts:z.array(z.string())}));
export type Navigation=z.infer<typeof navigationSchema>;
