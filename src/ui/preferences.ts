import {z} from 'zod';
const schema=z.strictObject({locale:z.enum(['sv','en']),soundEnabled:z.boolean(),musicVolume:z.number().min(0).max(1),effectsVolume:z.number().min(0).max(1),reduceMotion:z.boolean(),graphics:z.enum(['auto','full','simple']).default('auto')});
export type Preferences=z.infer<typeof schema>;
const defaults:Preferences={locale:'sv',soundEnabled:false,musicVolume:.18,effectsVolume:.35,reduceMotion:false,graphics:'auto'};
export function readPreferences():Preferences{try{return schema.parse(JSON.parse(localStorage.getItem('saecula-preferences-v1')??'null'));}catch{return {...defaults};}}
export function savePreferences(value:Preferences){try{localStorage.setItem('saecula-preferences-v1',JSON.stringify(schema.parse(value)));return true;}catch{return false;}}
