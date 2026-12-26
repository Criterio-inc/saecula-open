import {marketTermsSchema,marketGoodSchema} from '../data/marketSchema';
import {householdRoleSchema} from '../data/populationSchema';
import {estateSchema,powerTrackSchema} from '../data/interiorSchema';
import {buildingKindSchema} from '../data/civicSchema';
import {diplomaticActionSchema,casusSchema,peaceTermsSchema} from '../data/diplomacySchema';
import { z } from 'zod';
import {unitKindSchema,navigationSchema} from '../data/militarySchema';
import { gameConfigSchema } from '../data/schema';
import { mapSchema } from '../data/mapSchema';
import {scenarioSchema,worldSchema} from '../data/worldSchema';

const requestId = z.number().int().positive();
export const commandSchema = z.discriminatedUnion('type', [
  z.strictObject({id:requestId,type:z.literal('marketPropose'),terms:marketTermsSchema}),
  z.strictObject({id:requestId,type:z.literal('marketRespond'),offerId:z.number().int().positive(),accept:z.boolean()}),
  z.strictObject({id:requestId,type:z.literal('marketCancel'),contractId:z.number().int().positive()}),
  z.strictObject({id:requestId,type:z.literal('marketTransfer'),from:z.string(),to:z.string(),good:marketGoodSchema,quantity:z.number().int().positive().max(100000),keepReserve:z.boolean()}),
  z.strictObject({id:requestId,type:z.literal('populationAid'),provinceId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('populationTraining'),provinceId:z.string(),from:householdRoleSchema,to:householdRoleSchema}),
  z.strictObject({id:requestId,type:z.literal('buildProvince'),provinceId:z.string(),kind:buildingKindSchema}),
  z.strictObject({id:requestId,type:z.literal('loadCampaign'),config:gameConfigSchema,map:mapSchema,scenario:scenarioSchema,world:worldSchema}),
  z.strictObject({ id: requestId, type: z.literal('initialize'), config: gameConfigSchema, map: mapSchema.optional(), countryIds: z.array(z.string().min(1)).optional(),scenario:scenarioSchema.optional() }),
  z.strictObject({ id: requestId, type: z.literal('inspect') }),
  z.strictObject({id:requestId,type:z.literal('chooseEvent'),instanceId:z.number().int().positive(),optionId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('politicalReform'),reformId:z.string().min(1).max(80)}),
  z.strictObject({id:requestId,type:z.literal('politicalGovernment'),government:z.enum(['administrative-monarchy','council-republic'])}),
  z.strictObject({id:requestId,type:z.literal('politicalCancel')}),
  z.strictObject({id:requestId,type:z.literal('centralize')}),
  z.strictObject({id:requestId,type:z.literal('estatePrivilege'),group:estateSchema,grant:z.boolean()}),
  z.strictObject({id:requestId,type:z.literal('placateEstate'),group:estateSchema}),
  z.strictObject({id:requestId,type:z.literal('grantAutonomy'),provinceId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('setTolerance'),value:z.number().int().min(-2).max(2)}),
  z.strictObject({id:requestId,type:z.literal('adoptFaith'),religion:z.string()}),
  z.strictObject({id:requestId,type:z.literal('acceptCulture'),culture:z.string()}),
  z.strictObject({id:requestId,type:z.literal('setPrimaryCulture'),culture:z.string()}),
  z.strictObject({id:requestId,type:z.literal('startMission'),provinceId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('cancelMission')}),
  z.strictObject({id:requestId,type:z.literal('startCulturalProgram'),provinceId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('cancelCulturalProgram')}),
  z.strictObject({id:requestId,type:z.literal('researchTechnology'),track:powerTrackSchema}),
  z.strictObject({id:requestId,type:z.literal('advanceTradition'),groupId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('advanceNationalTradition')}),
  z.strictObject({id:requestId,type:z.literal('concedeRebellion'),rebellionId:z.string()}),
  z.strictObject({ id: requestId, type: z.literal('setOwner'), provinceId: z.string(), owner: z.string().nullable() }),
  z.strictObject({id:requestId,type:z.literal('timeControl'),paused:z.boolean().optional(),speed:z.number().int().min(1).max(5).optional()}),
  z.strictObject({id:requestId,type:z.literal('advanceDays'),days:z.number().int().min(0).max(36600)}),
  z.strictObject({id:requestId,type:z.literal('chooseCountry'),countryId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('developProvince'),provinceId:z.string(),kind:z.enum(['tax','production','manpower'])}),
  z.strictObject({id:requestId,type:z.literal('setTaxRate'),rate:z.enum(['low','normal','high'])}),
  z.strictObject({id:requestId,type:z.literal('advisor'),kind:z.enum(['administration','diplomacy','military']),hire:z.boolean()}),
  z.strictObject({id:requestId,type:z.literal('raiseStability')}),
  z.strictObject({id:requestId,type:z.literal('leaveUnion')}),
  z.strictObject({id:requestId,type:z.literal('enactDecree'),decreeId:z.string().max(40)}),
  z.strictObject({id:requestId,type:z.literal('loan'),action:z.enum(['take','repay'])}),
  z.strictObject({id:requestId,type:z.literal('restore'),world:worldSchema}),
  z.strictObject({id:requestId,type:z.literal('recruit'),provinceId:z.string(),unitType:unitKindSchema}),
  z.strictObject({id:requestId,type:z.literal('moveFormation'),formationId:z.string(),targetId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('mergeFormations'),formationId:z.string(),otherId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('splitFormation'),formationId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('appointLeader'),formationId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('buildFort'),provinceId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('embark'),armyId:z.string(),fleetId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('disembark'),armyId:z.string(),targetId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('blockade'),formationId:z.string(),enabled:z.boolean()}),
  z.strictObject({id:requestId,type:z.literal('retreat'),formationId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('reinforceFormation'),formationId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('dismissFormation'),formationId:z.string()}),
  z.strictObject({id:requestId,type:z.literal('beginExercise')}),
  z.strictObject({id:requestId,type:z.literal('respondAiOffer'),offerId:z.number().int().positive(),kind:z.enum(['peace','diplomacy']),accept:z.boolean()}),
  z.strictObject({id:requestId,type:z.literal('setAiMode'),enabled:z.boolean(),spectator:z.boolean()}),
  z.strictObject({id:requestId,type:z.literal('diplomaticAction'),targetId:z.string(),action:diplomaticActionSchema,provinceId:z.string().optional()}),
  z.strictObject({id:requestId,type:z.literal('declareWar'),targetId:z.string(),cause:casusSchema,provinceId:z.string().nullable()}),
  z.strictObject({id:requestId,type:z.literal('offerPeace'),warId:z.string(),beneficiary:z.enum(['self','opponent']),terms:peaceTermsSchema}),


]);

export const snapshotSchema = z.strictObject({
  phase: z.union([z.literal(0), z.literal('1b'),z.literal(2),z.literal(3),z.literal(4),z.literal(5),z.literal(6),z.literal(7),z.literal(8)]),
  date: z.string(),
  seed: z.number().int().nonnegative(),
  countryCount: z.number().int().nonnegative(),
  provinceCount: z.number().int().nonnegative(),
  ownership: z.record(z.string(), z.string().nullable()).optional(),
  world:worldSchema.optional(),
  navigation:navigationSchema.optional(),
});

export const responseSchema = z.discriminatedUnion('type', [
  z.strictObject({ id: z.number().int().nonnegative(), type: z.literal('snapshot'), snapshot: snapshotSchema }),
  z.strictObject({ id: z.number().int().nonnegative(), type: z.literal('error'), code: z.enum(['MARKET_CONTROL','MARKET_NO_SUPPLY','TECHNOLOGY_REQUIRED','INVALID_COMMAND', 'NOT_INITIALIZED', 'INVALID_PROVINCE', 'INVALID_OWNER','NO_PLAYER','NOT_OWNED','INSUFFICIENT_FUNDS','INSUFFICIENT_POWER','LIMIT_REACHED','INVALID_SAVE','INVALID_FORMATION','INSUFFICIENT_MANPOWER','NO_ROUTE','MILITARY_ACCESS','FORMATION_BUSY','TRANSPORT_CAPACITY','INVALID_COAST','INVALID_DIPLOMACY','DIPLOMAT_BUSY','TRUCE','NO_CASUS','INVALID_PEACE','PEACE_REJECTED','INVALID_EVENT','EVENT_PENDING','OPTION_UNAVAILABLE','SHARED_CROWN','AT_WAR']) }),
]);

export type SimCommand = z.infer<typeof commandSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export type SimResponse = z.infer<typeof responseSchema>;
