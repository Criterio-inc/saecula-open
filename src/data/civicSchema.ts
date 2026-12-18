import {z} from 'zod';
import {validDate} from '../sim/calendar';
export const buildingKindSchema=z.enum(['counting-house','workshop','roads']);
export type BuildingKind=z.infer<typeof buildingKindSchema>;
export const infrastructureSchema=z.strictObject({tax:z.number().min(0).max(2),production:z.number().min(0).max(2),movement:z.number().min(0).max(.8),supply:z.number().min(0).max(2)});
export const emptyInfrastructure=()=>({tax:0,production:0,movement:0,supply:0});
export const constructionSchema=z.strictObject({kind:buildingKindSchema,remainingDays:z.number().int().positive(),started:z.string().refine(validDate),paidBy:z.string()}).nullable();
export const civicBalanceSchema=z.strictObject({
 rankThresholds:z.tuple([z.number().int().positive(),z.number().int().positive()]).refine(([a,b])=>b>a),
 initialRepublicanTradition:z.number().min(0).max(100),traditionRecovery:z.number().min(0).max(1),traditionExhaustion:z.number().min(0).max(1),traditionReformCost:z.number().min(0).max(20),traditionStabilityPenalty:z.number().min(0).max(2),traditionUnrest:z.number().min(0).max(2),
 buildings:z.array(z.strictObject({id:buildingKindSchema,cost:z.number().int().positive().safe(),days:z.number().int().positive().max(3660),track:z.enum(['administration','diplomacy','military']),level:z.number().int().min(1).max(30),effects:infrastructureSchema})).length(3).refine(items=>new Set(items.map(b=>b.id)).size===3).refine(items=>['tax','production','movement','supply'].every(key=>items.reduce((n,b)=>n+b.effects[key as keyof typeof b.effects],0)<=(key==='movement'?.8:2))),
});
