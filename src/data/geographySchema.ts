import { z } from 'zod';
import { pointSchema } from './mapSchema';
import { historicalSourceSchema } from './countrySchema';
const name=z.strictObject({sv:z.string(),en:z.string()});
export const geographyModelSchema=z.strictObject({
  source:z.string(),confidence:z.literal('låg'),references:z.array(historicalSourceSchema),
  rules:z.strictObject({coldLatitude:z.number(),mountainColdLatitude:z.number(),forestBounds:z.tuple([z.number(),z.number(),z.number(),z.number()]),dryBounds:z.tuple([z.number(),z.number(),z.number(),z.number()])}),
  limitations:z.array(z.string()).min(1),
});
export const geographicLinksSchema=z.strictObject({
  source:z.string(),confidence:z.literal('låg'),basis:z.string(),
  straits:z.array(z.strictObject({name,from:pointSchema,to:pointSchema})),
  ports:z.array(z.strictObject({name,location:pointSchema})),limitations:z.array(z.string()).min(1),
});
