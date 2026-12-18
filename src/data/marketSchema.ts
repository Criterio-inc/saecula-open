import {z} from 'zod';
export const marketGoods=['grain','fish','timber','iron','copper','wool','cloth','wine','salt','horses','naval-supplies','spices','precious-metals'] as const;
export const marketGoodSchema=z.enum(marketGoods);
const amount=z.number().int().nonnegative().safe(),vector=z.array(amount).length(13);
export const marketBalanceSchema=z.strictObject({
 source:z.string(),confidence:z.literal('låg'),unitScale:z.literal(1000),basicShare:z.number().min(.1).max(.9),basicYield:z.number().positive().max(10),needPerTenThousand:z.number().positive().max(2),
 needs:z.record(marketGoodSchema,z.number().nonnegative().max(2)),initialMonths:z.number().min(0).max(6),storageMonths:z.number().min(2).max(36),spoilage:z.number().min(0).max(.1),householdBudget:z.number().min(.5).max(3),aidBudget:z.number().min(0).max(1),
 landKmPerDay:z.number().positive(),seaKmPerDay:z.number().positive(),feePerUnit:z.number().nonnegative(),feePerUnitKm:z.number().nonnegative(),landLoss:z.number().min(0).max(.2),seaLoss:z.number().min(0).max(.2),maximumShipment:amount.positive().max(100000),blockedDays:amount.positive().max(90),offerDays:amount.positive().max(90),maximumContracts:z.literal(6),maximumShipments:z.literal(192),historyLimit:z.literal(96),
});
const warehouseSchema=z.strictObject({region:z.string(),stock:vector,productionRemainder:z.array(z.number().min(0).max(1)).length(13),last:z.strictObject({date:z.string(),production:vector,needs:vector,consumption:vector,budget:amount,spent:amount,supply:z.number().min(0).max(100)}).nullable()});
export const marketTermsSchema=z.strictObject({from:z.string(),to:z.string(),good:marketGoodSchema,quantity:amount.positive().max(100000),price:amount.positive().max(100000),months:amount.positive().max(60),keepReserve:z.boolean(),replaces:amount.positive().nullable()});
const contractSchema=marketTermsSchema.extend({id:amount.positive(),seller:z.string(),buyer:z.string(),created:z.string(),expires:z.string(),status:z.enum(['active','cancelled','expired','replaced']),lastResult:z.string(),freight:amount,sent:amount,received:amount});
const offerSchema=marketTermsSchema.extend({id:amount.positive(),proposer:z.string(),seller:z.string(),buyer:z.string(),created:z.string(),expires:z.string(),score:z.number(),reasons:z.array(z.strictObject({key:z.string(),value:z.number()})).max(8)});
const shipmentSchema=z.strictObject({id:amount.positive(),contractId:amount.nullable(),seller:z.string(),buyer:z.string(),from:z.string(),to:z.string(),good:marketGoodSchema,quantity:amount.positive(),held:amount,fee:amount,lossRate:z.number().min(0).max(1),route:z.array(z.string()).min(2).max(650),edge:amount,remaining:amount,blocked:amount,returning:z.boolean(),created:z.string()});
export const marketStateSchema=z.strictObject({revision:amount,nextId:amount.positive(),warehouses:z.record(z.string(),warehouseSchema),prices:z.record(z.string(),vector),history:z.array(z.strictObject({date:z.string(),prices:vector})).max(12),offers:z.array(offerSchema).max(128),contracts:z.array(contractSchema).max(512),shipments:z.array(shipmentSchema).max(192),
 ledger:z.strictObject({opening:vector,produced:vector,consumed:vector,spoiled:vector,lost:vector,endowment:amount,householdSpent:amount,householdExpired:amount,importsPaid:amount,refunded:amount,sellerReceived:amount,fees:amount}),
 journal:z.array(z.strictObject({id:amount,date:z.string(),kind:z.string(),from:z.string(),to:z.string(),good:marketGoodSchema,quantity:amount,money:amount,reason:z.string()})).max(96),
 totals:z.strictObject({proposed:amount,accepted:amount,rejected:amount,expired:amount,cancelled:amount,dispatched:amount,delivered:amount,returned:amount,lost:amount}),
});
export type MarketState=z.infer<typeof marketStateSchema>;
export type MarketTerms=z.infer<typeof marketTermsSchema>;
export type MarketGood=typeof marketGoods[number];
export const zeroGoods=()=>marketGoods.map(()=>0);
