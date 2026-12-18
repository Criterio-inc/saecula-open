import { z } from 'zod';

export const confidenceSchema = z.enum(['hög', 'medel', 'låg']);
export const pointSchema = z.tuple([z.number().finite(), z.number().finite()]);
const ringSchema = z.array(pointSchema).min(4).refine((ring) => {
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  return first[0] === last[0] && first[1] === last[1];
}, 'Unclosed ring');
export const multiPolygonSchema = z.array(z.array(ringSchema).min(1)).min(1);

export const mapSettingsSchema = z.strictObject({
  bounds: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  projection: z.union([
    z.strictObject({ type: z.literal('lambert-azimuthal-equal-area'), center: pointSchema }),
    z.strictObject({ type: z.literal('albers-equal-area'), standard: z.tuple([z.number(), z.number()]), center: pointSchema }),
  ]),
  landProvinceTarget: z.number().int().positive(),
  seaZoneTarget: z.number().int().positive(),
  lloydIterations: z.number().int().min(0).max(20),
}).refine((value) => value.bounds[0] < value.bounds[2] && value.bounds[1] < value.bounds[3], 'Invalid bounds');

export const provinceSchema = z.strictObject({
  id: z.string().min(1),
  name: z.strictObject({ sv: z.string().min(1), en: z.string().min(1) }),
  kind: z.enum(['land', 'sea']),
  owner: z.string().nullable(),
  controller: z.string().nullable(),
  geometry: multiPolygonSchema,
  center: pointSchema,
  location: pointSchema,
  neighbors: z.array(z.string()),
  terrain: z.enum(['plains', 'mountains', 'forest', 'desert', 'sea', 'unknown']),
  climate: z.enum(['temperate', 'cold', 'arid', 'sea', 'unknown']),
  coast: z.boolean(),
  port: z.boolean(),
  development: z.strictObject({ tax: z.number().nonnegative(), production: z.number().nonnegative(), manpower: z.number().nonnegative() }).nullable(),
  culture: z.string().nullable(),
  religion: z.string().nullable(),
  tradeGood: z.string().nullable(),
  fortification: z.number().int().nonnegative().nullable(),
  buildings: z.array(z.string()),
  unrest: z.number().nullable(),
  autonomy: z.number().min(0).max(100).nullable(),
  supplyCapacity: z.number().nonnegative().nullable(),
  population: z.number().int().nonnegative().nullable(),
  source: z.string().min(1),
  confidence: confidenceSchema,
  geometrySource: z.string().min(1),
  geometryConfidence: confidenceSchema,
  regionId: z.string().nullable().default(null),
  ownershipStatus: z.enum(['estimated', 'unresolved', 'none']).default('unresolved'),
  terrainSource: z.string().default('not-classified'),
  climateSource: z.string().default('not-classified'),
  environmentConfidence: confidenceSchema.default('låg'),
  portStatus: z.enum(['estimated', 'unresolved', 'none']).default('unresolved'),
});

export const mapSchema = z.strictObject({
  version: z.literal(1),
  seed: z.number().int().nonnegative(),
  settings: mapSettingsSchema,
  bounds: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  landMask: multiPolygonSchema,
  seaMask: multiPolygonSchema,
  lakes: z.array(z.array(ringSchema).min(1)),
  rivers: z.array(z.array(pointSchema).min(2)),
  mountains: z.array(z.strictObject({ name: z.string(), geometry: multiPolygonSchema })),
  provinces: z.array(provinceSchema),
  crossings: z.array(z.strictObject({ from: z.string(), to: z.string(), type: z.literal('strait'), source: z.string(), name: z.strictObject({sv:z.string(),en:z.string()}).optional(), confidence: confidenceSchema.default('låg') })),
  regions: z.array(z.strictObject({ id:z.string(),name:z.strictObject({sv:z.string(),en:z.string()}),owner:z.string().nullable(),source:z.array(z.string()).min(1),basis:z.string(),limitations:z.array(z.string()),status:z.enum(['estimated','unresolved']),confidence:confidenceSchema })).default([]),
  capitals: z.array(z.strictObject({ countryId:z.string(),provinceId:z.string(),name:z.strictObject({sv:z.string(),en:z.string()}),location:pointSchema,position:pointSchema,source:z.array(z.string()).min(1),confidence:confidenceSchema })).default([]),
});

export type Province = z.infer<typeof provinceSchema>;
export type AtlasMap = z.infer<typeof mapSchema>;
export type MapSettings = z.infer<typeof mapSettingsSchema>;
