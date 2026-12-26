import {marketGoods} from './marketSchema';
import {z} from 'zod';
import {scenarioSchema,type Scenario} from './worldSchema';
import {gameConfigSchema,type GameConfig} from './schema';
import type {AtlasMap} from './mapSchema';
import {fingerprint,rulersBeforeCourt,validateScenarioData} from './scenario';
import {validEventCatalog} from './eventCatalog';
import {validInteriorCatalog} from './interiorCatalog';
import type {ReturnTypeOfCatalog} from '../ui/catalogTypes';
import sv from '../../data/locales/sv.json';
import en from '../../data/locales/en.json';

const files=['balance.json','military.json','diplomacy.json','ai.json','interior.json','knowledge.json','identity.json','events.json'] as const;
const targets={ 'balance.json':'balance','military.json':'military','diplomacy.json':'diplomacy','ai.json':'ai','interior.json':'interior','knowledge.json':'knowledge','identity.json':'identity','events.json':'events'} as const;
export const modPackageSchema=z.strictObject({format:z.literal('saecula-mod'),version:z.literal(1),id:z.string().regex(/^[a-z0-9-]{1,60}$/),name:z.string().trim().min(1).max(80),overlays:z.partialRecord(z.enum(files),z.unknown()).refine(value=>Object.keys(value).length>0)});
export type ModPackage=z.infer<typeof modPackageSchema>;
export const campaignRulesSchema=z.strictObject({config:gameConfigSchema,scenario:scenarioSchema,modName:z.string().max(80).nullable(),campaignId:z.string().uuid().optional()});
export type CampaignRules=z.infer<typeof campaignRulesSchema>;

/** Objects overlay recursively; arrays are complete replacements. Prototype keys are never accepted. */
function overlay(base:unknown,patch:unknown):unknown{
 if(patch&&typeof patch==='object'&&!Array.isArray(patch)){
  const out:Record<string,unknown>=base&&typeof base==='object'&&!Array.isArray(base)?structuredClone(base) as Record<string,unknown>:{};
  for(const [key,value] of Object.entries(patch)){if(['__proto__','constructor','prototype'].includes(key))throw new Error('INVALID_MOD');out[key]=overlay(out[key],value);}
  return out;
 }
 return structuredClone(patch);
}
function validPresentation(scenario:Scenario){
 if(scenario.balance.goods.length!==13||marketGoods.some(id=>!scenario.balance.goods.some(g=>g.id===id))||Object.keys(scenario.balance.market.needs).length!==13)return false;
 if(scenario.balance.population.needBasket.some(item=>!scenario.balance.goods.some(g=>g.id===item.good)))return false;
 const text=(key:string)=>Object.hasOwn(sv,key)&&Object.hasOwn(en,key);
 const scan=(value:unknown):boolean=>{
  if(Array.isArray(value))return value.every(scan);
  if(value&&typeof value==='object')return Object.entries(value).every(([key,item])=>key.endsWith('Key')?typeof item==='string'&&text(item):key==='url'?typeof item==='string'&&/^https?:\/\//.test(item):scan(item));
  return true;
 };
 return scan(scenario)&&[...scenario.identity.religions,...scenario.identity.cultures].every(item=>text(item.id))&&scenario.balance.goods.map(g=>g.id).sort().join('|')===validateScenarioData().balance.goods.map(g=>g.id).sort().join('|');
}
export async function scenarioSignature(config:GameConfig,map:AtlasMap,scenario:Omit<Scenario,'fingerprint'>){
 return fingerprint({config:{startDate:config.startDate,endYear:config.endYear,seed:config.seed},map,countries:scenario.countries,rulers:scenario.rulers,balance:scenario.balance,military:scenario.military,diplomacy:scenario.diplomacy,ai:scenario.ai,interior:scenario.interior,knowledge:scenario.knowledge,identity:scenario.identity,eventsCatalog:scenario.events,goals:scenario.goals});
}
export async function buildCampaign(config:GameConfig,map:AtlasMap,catalog:ReturnTypeOfCatalog,pack?:ModPackage):Promise<CampaignRules>{
 let input:unknown={...validateScenarioData(),countries:catalog.countries,fingerprint:'pending'};
 if(pack)for(const [file,value] of Object.entries(modPackageSchema.parse(pack).overlays))input=overlay(input,{[targets[file as keyof typeof targets]]:value});
 const scenario=scenarioSchema.parse(input);
 if(!validPresentation(scenario)||!validEventCatalog(scenario)||!validInteriorCatalog(scenario,map)||new Set(scenario.balance.goods.map(g=>g.id)).size!==scenario.balance.goods.length)throw new Error('INVALID_MOD');
 scenario.fingerprint=await scenarioSignature(config,map,scenario);
 return {config,scenario,modName:pack?.name??null,campaignId:crypto.randomUUID()};
}
export async function verifyCampaign(rules:CampaignRules,map:AtlasMap,catalog:ReturnTypeOfCatalog){
 const value=campaignRulesSchema.parse(rules);
 // V1 overlays change rules, not physical geography, country identities, or historical people.
 if(!validPresentation(value.scenario)||JSON.stringify(value.scenario.countries)!==JSON.stringify(catalog.countries)||![validateScenarioData().rulers,rulersBeforeCourt()].some(known=>JSON.stringify(value.scenario.rulers)===JSON.stringify(known))||!validEventCatalog(value.scenario)||!validInteriorCatalog(value.scenario,map)||value.scenario.fingerprint!==await scenarioSignature(rules.config,map,rules.scenario))throw new Error('INVALID_MOD');
 // En kampanj från en äldre version får de nya fälten med standardvärden och därmed en ny signatur.
 value.scenario.fingerprint=await scenarioSignature(value.config,map,value.scenario);
 return value;
}
