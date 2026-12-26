// Hovet: kända furstar, namnförråd och arvsordning (scenario) samt levande personer och kungalängd (sparfilen).
import { z } from 'zod';
import { modifiersSchema, powerTrackSchema } from './interiorSchema';
const word = z.strictObject({ sv: z.string().min(1), en: z.string().min(1) }), ids = z.record(z.string(), z.string());
export const decreeSchema = z.strictObject({ id: z.string(), track: powerTrackSchema, power: z.number().int().positive(), days: z.number().int().positive(), effects: modifiersSchema.partial() });
export const courtSchema = z.strictObject({
  lifespans: z.record(z.string(), z.string().regex(/^\d{4}(-\d{2})?$/)),
  childless: z.array(z.string()),
  realms: z.record(z.string(), z.strictObject({ title: z.string(), pool: z.string() })),
  heirs: ids, elected: ids,
  unions: z.record(z.string(), z.strictObject({ senior: z.string() })),
  pools: z.record(z.string(), z.strictObject({ m: z.array(word).min(1), f: z.array(word), houses: z.array(z.string()).min(1) })),
  numerals: z.record(z.string(), z.record(z.string(), z.number().int().positive())),
  decrees: z.array(decreeSchema),
});
export type Court = z.infer<typeof courtSchema>;
export type Decree = z.infer<typeof decreeSchema>;
const skill = z.number().int().min(1).max(6);
export const livingPersonSchema = z.strictObject({ name: word, house: z.string().nullable(), born: z.string(), female: z.boolean(), skills: z.strictObject({ administration: skill, diplomacy: skill, military: skill }), regnal: z.number().int().positive().nullable(), realm: z.string() });
export type LivingPerson = z.infer<typeof livingPersonSchema>;
export const courtStateSchema = z.strictObject({
  nextId: z.number().int().positive(),
  names: z.record(z.string(), z.record(z.string(), z.number().int().positive())),
  line: z.record(z.string(), z.array(z.strictObject({ id: z.string(), since: z.string() })).max(80)),
  decrees: z.record(z.string(), z.array(z.strictObject({ id: z.string(), expires: z.string() })).max(3)),
});
export type CourtState = z.infer<typeof courtStateSchema>;
export const emptyCourt = (): CourtState => ({ nextId: 1, names: {}, line: {}, decrees: {} });
