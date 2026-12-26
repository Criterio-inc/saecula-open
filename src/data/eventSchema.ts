import {z} from 'zod';
import {validDate} from '../sim/calendar';
import {modifierSchema,estateSchema,powerTrackSchema} from './interiorSchema';
import {gameplayGovernmentSchema} from './rulerSchema';
const count=z.number().int().nonnegative().safe(),date=z.string().refine(validDate),id=z.string().regex(/^[a-z][a-z0-9-]*$/);
/** Berättelser med utlösare dras aldrig i lotteriet. Reglerna väcker dem när något har hänt. */
export const storyTriggers=['succession','minor','contested','election','crown','crown-lost'] as const;
export type StoryTrigger=(typeof storyTriggers)[number];
export const eventEffectSchema=z.discriminatedUnion('kind',[
 z.strictObject({kind:z.literal('money'),amount:z.number().int().safe()}),
 z.strictObject({kind:z.literal('power'),track:powerTrackSchema,amount:z.number().int()}),
 z.strictObject({kind:z.enum(['stability','prestige','legitimacy','unrest','autonomy','tolerance']),amount:z.number().int()}),
 z.strictObject({kind:z.literal('loyalty'),group:estateSchema,amount:z.number().int()}),
 z.strictObject({kind:z.literal('modifier'),modifier:modifierSchema,amount:z.number().finite().min(-10).max(10),days:count.positive().max(36525)}).refine((e)=>e.modifier==='acceptance'||Math.abs(e.amount)<=.5,'Percentage effects must be between -0.5 and 0.5'),
 z.strictObject({kind:z.literal('flag'),flag:id}),
 z.strictObject({kind:z.literal('faith'),religion:id}),
 z.strictObject({kind:z.literal('crown'),choice:z.enum(['own','union'])}),
 z.strictObject({kind:z.literal('claim')}),
]);
export const eventOptionSchema=z.strictObject({id,titleKey:z.string().min(1),cost:z.strictObject({coins:count,months:z.number().positive().max(24).optional(),power:z.strictObject({administration:count,diplomacy:count,military:count})}),effects:z.array(eventEffectSchema).max(12)});
export const eventDefinitionSchema=z.strictObject({id,titleKey:z.string().min(1),bodyKey:z.string().min(1),kind:z.enum(['generic','historical']),source:z.array(id),weight:z.number().positive().finite(),once:z.boolean(),cooldownDays:count.positive(),conditions:z.strictObject({yearMin:z.number().int().min(1444),yearMax:z.number().int().max(1836),war:z.enum(['any','peace','war']),flags:z.array(id),absentFlags:z.array(id),trigger:z.enum(storyTriggers).optional(),countries:z.array(id).min(1).optional(),sharedCrown:z.boolean().optional(),flagAge:z.strictObject({flag:id,days:count}).optional(),faith:id.optional(),government:gameplayGovernmentSchema.optional(),minTechnology:count.max(30).optional(),minDevelopment:count.optional(),minUnrest:z.number().min(0).max(100).optional(),coastal:z.boolean().optional(),good:id.optional()}),options:z.array(eventOptionSchema).min(2).max(4)});
export const eventsCatalogSchema=z.strictObject({version:z.literal(1),balance:z.strictObject({monthlyChance:z.number().min(0).max(1),countryCooldownDays:count.positive(),historyLimit:count.positive().max(1000)}),flags:z.array(id),sources:z.array(z.strictObject({id,url:z.url(),publisher:z.string(),title:z.string(),notes:z.string()})),events:z.array(eventDefinitionSchema).min(60)});
export type EventsCatalog=z.infer<typeof eventsCatalogSchema>;
export type EventDefinition=z.infer<typeof eventDefinitionSchema>;
export type EventOption=z.infer<typeof eventOptionSchema>;
export type EventEffect=z.infer<typeof eventEffectSchema>;
export const eventInstanceSchema=z.strictObject({id:count.positive(),countryId:id,eventId:id,provinceId:z.string().nullable(),created:date});
export type EventInstance=z.infer<typeof eventInstanceSchema>;
export const eventsStateSchema=z.strictObject({revision:count,nextId:count.positive(),countries:z.record(id,z.strictObject({lastEvent:date.nullable(),seen:z.record(id,date),flags:z.record(id,date)})),pending:z.array(eventInstanceSchema).max(200),active:z.array(z.strictObject({id:count.positive(),instanceId:count.positive(),countryId:id,eventId:id,optionId:id,effectIndex:count,started:date,expires:date})).max(2000),history:z.array(z.strictObject({instanceId:count.positive(),countryId:id,eventId:id,optionId:id.nullable(),provinceId:z.string().nullable(),created:date,date,ai:z.boolean(),score:z.number().finite(),alternatives:z.array(z.strictObject({optionId:id,score:z.number().finite(),available:z.boolean(),reasons:z.array(z.strictObject({key:z.enum(['eventAiCoins','eventAiReserve','eventAiPower','eventAiEffects']),value:z.number().finite()}))}))})).max(1000),totals:z.strictObject({drawn:count,chosen:count,aiChoices:count,lapsed:count})});
export const tradeBalanceSchema=z.strictObject({incomeShare:z.number().positive().max(1),merchantBonus:z.number().min(0).max(1),warFactor:z.number().positive().max(1),minimumPriceFactor:z.number().positive().max(1),maximumPriceFactor:z.number().min(1).max(5),adjustment:z.number().positive().max(1),elasticity:z.number().positive().max(3),historyMonths:count.positive().max(120)});
export const tradeStateSchema=z.strictObject({revision:count,baselinePopulation:count.positive(),baselineOutput:z.record(id,z.number().nonnegative().finite()),prices:z.record(id,count.positive()),output:z.record(id,z.number().nonnegative().finite()),demandIndex:z.number().nonnegative().finite(),history:z.array(z.strictObject({date,prices:z.record(id,count.positive())})).max(120)});
