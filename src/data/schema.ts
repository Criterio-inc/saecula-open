import { z } from 'zod';

export const localeSchema = z.enum(['sv', 'en']);
export type Locale = z.infer<typeof localeSchema>;

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Invalid calendar date');

export const gameConfigSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  startDate: dateSchema,
  endYear: z.number().int().min(1).max(9999),
  seed: z.number().int().min(0).max(0xffffffff),
  defaultLocale: localeSchema,
}).refine((value) => value.endYear >= Number(value.startDate.slice(0, 4)), {
  message: 'End year precedes start date', path: ['endYear'],
});

export type GameConfig = z.infer<typeof gameConfigSchema>;
