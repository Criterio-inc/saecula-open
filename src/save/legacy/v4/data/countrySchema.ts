// Frozen project schema from 467ec2b; migration boundary only.
import { z } from 'zod';
import { confidenceSchema } from './mapSchema';
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const countrySchema = z.strictObject({
  id:z.string().min(1), name:z.strictObject({sv:z.string().min(1),en:z.string().min(1)}),
  color,
  flag:z.strictObject({pattern:z.enum(['bands','cross','quartered']),colors:z.tuple([color,color,color])}),
  source:z.array(z.string()).min(1),confidence:confidenceSchema,
  confidenceScope:z.literal('identity-only'),geometryConfidence:z.enum(['unresolved','låg']),
  ownerAssignmentAllowed:z.boolean(),union:z.string().nullable(),
});
export const unionSchema = z.strictObject({
  id:z.string(),name:z.strictObject({sv:z.string(),en:z.string()}),members:z.array(z.string()).min(2),
  source:z.array(z.string()).min(1),confidence:confidenceSchema,asOf:z.literal('1444-01-01'),
});
export const historicalSourceSchema = z.strictObject({ id:z.string(),title:z.string(),url:z.url().refine((url)=>['https:','http:'].includes(new URL(url).protocol)),publisher:z.string(),reuse:z.enum(['facts-only-reference','public-domain']) });
export type CountryRecord = z.infer<typeof countrySchema>;
