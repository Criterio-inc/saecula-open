import { z } from 'zod';
import { pointSchema, confidenceSchema } from './mapSchema';

const name = z.strictObject({ sv: z.string().min(1), en: z.string().min(1) });
export const reconstructionRegionSchema = z.strictObject({
  id: z.string().min(1), owner: z.string().nullable(), name,
  polygon: z.array(pointSchema).min(4).refine((ring) => ring[0]![0] === ring.at(-1)![0] && ring[0]![1] === ring.at(-1)![1], 'Unclosed reconstruction ring'),
  priority: z.number().int(), anchor: pointSchema,
  source: z.array(z.string()).min(1), basis: z.string().min(1), limitations: z.array(z.string()),
  confidence: z.literal('låg'), status: z.enum(['estimated', 'unresolved']),
  capital: z.strictObject({ name, location: pointSchema, source: z.array(z.string()).min(1) }).optional(),
}).refine((region) => region.status !== 'unresolved' || region.owner === null, 'Unresolved territory must have no owner');
export const reconstructionSchema = z.strictObject({
  regions: z.array(reconstructionRegionSchema),
  countries: z.array(z.strictObject({ id: z.string(), name, source: z.array(z.string()).min(1), confidence: confidenceSchema, basis: z.string() })),
  sources: z.array(z.strictObject({ id: z.string(), title: z.string(), publisher: z.string(), url: z.url(), reuse: z.enum(['facts-only-reference', 'public-domain']) })),
});
export type ReconstructionRegion = z.infer<typeof reconstructionRegionSchema>;
