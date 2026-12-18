import {z} from 'zod';
import {confidenceSchema} from './mapSchema';
import {historicalSourceSchema} from './countrySchema';
const name=z.strictObject({sv:z.string(),en:z.string()});
export const rulerSchema=z.strictObject({id:z.string(),name,birthDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),birthYear:z.number().int().nullable(),dynasty:z.string().nullable(),source:z.array(z.string()).min(1),confidence:confidenceSchema,notes:z.array(z.string())});
export const gameplayGovernmentSchema=z.enum(['feudal-monarchy','merchant-republic','noble-republic','theocracy','tribal','administrative-monarchy','council-republic']);
export const governmentSchema=z.strictObject({countryId:z.string(),rulerId:z.string().nullable(),regentId:z.string().nullable(),heirId:z.string().nullable().default(null),government:z.enum(['feudal-monarchy','merchant-republic','noble-republic','theocracy','tribal']).nullable(),source:z.array(z.string()).min(1),confidence:confidenceSchema,notes:z.array(z.string())});
export const rulerCatalogSchema=z.strictObject({rulers:z.array(rulerSchema),governments:z.array(governmentSchema),sources:z.array(historicalSourceSchema)});
export type RulerCatalog=z.infer<typeof rulerCatalogSchema>;
