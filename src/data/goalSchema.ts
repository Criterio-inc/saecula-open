// Riksmål (fas 4): konkreta, historiskt inspirerade mål som ger en belöning när de är uppfyllda. Gäller alla riken på
// samma villkor; AI:n strävar inte särskilt efter dem men får samma belöning om den når dem.
import { z } from 'zod';

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const count = z.number().int().positive();
const condition = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('own'), provinces: z.array(z.string().min(1)).min(1) }),
  z.strictObject({ kind: z.literal('develop'), province: z.string().min(1), total: count }),
  z.strictObject({ kind: z.literal('realmDevelopment'), gain: count }),
  z.strictObject({ kind: z.literal('army'), strength: count, /** Så många fler än vid starten, när riket redan har en stor armé. */ gain: z.number().int().nonnegative().default(0) }),
  z.strictObject({ kind: z.literal('fleet'), ships: count }),
  z.strictObject({ kind: z.literal('treasuryGain'), amount: count }),
  z.strictObject({ kind: z.literal('alliance'), with: z.array(z.string().min(1)) }),
  z.strictObject({ kind: z.literal('buildings'), count }),
  z.strictObject({ kind: z.literal('technology'), total: count }),
]);
const reward = z.strictObject({
  prestige: z.number().int().min(0).max(50).default(0),
  treasury: z.number().min(0).max(5000).default(0),
  administration: z.number().int().min(0).max(300).default(0),
  diplomacy: z.number().int().min(0).max(300).default(0),
  military: z.number().int().min(0).max(300).default(0),
});
export const goalSchema = z.strictObject({ id, titleKey: z.string().min(1), bodyKey: z.string().min(1), condition, reward });
export const goalCatalogSchema = z.strictObject({
  /** Mål som alla riken utan egna mål får, och som läggs efter rikets egna. */
  generic: z.array(goalSchema).min(1),
  countries: z.record(z.string(), z.array(goalSchema).min(1)),
});
export const goalStateSchema = z.strictObject({
  baseline: z.strictObject({ development: z.number().nonnegative(), treasury: z.number(), army: z.number().nonnegative().default(0) }),
  completed: z.array(z.strictObject({ id, date: z.string() })),
});

export type Goal = z.infer<typeof goalSchema>;
export type GoalCatalog = z.infer<typeof goalCatalogSchema>;
export type GoalState = z.infer<typeof goalStateSchema>;
