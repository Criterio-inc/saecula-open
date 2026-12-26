import rawEvents from '../../data/events.json';
import rawGoals from '../../data/goals.json';
import {goalCatalogSchema,type GoalCatalog} from './goalSchema';
import {eventsCatalogSchema,type EventsCatalog} from './eventSchema';
import rawInterior from '../../data/interior.json';
import rawKnowledge from '../../data/knowledge.json';
import rawIdentity from '../../data/identity.json';
import {interiorBalanceSchema,knowledgeSchema,identitySchema,type InteriorBalance,type Knowledge,type Identity} from './interiorSchema';
import rawAi from '../../data/ai.json';
import {aiBalanceSchema,type AiBalance} from './aiSchema';
import rawDiplomacy from '../../data/diplomacy.json';
import {diplomacyBalanceSchema,type DiplomacyBalance} from './diplomacySchema';
import rawMilitary from '../../data/military.json';
import {militaryBalanceSchema,type MilitaryBalance} from './militarySchema';
import rawBalance from '../../data/balance.json';
import rawRulers from '../../data/rulers.json';
import rawCourt from '../../data/court.json';
import {mergeCourt} from './courtCatalog';
import {balanceSchema} from './worldSchema';
import {rulerCatalogSchema} from './rulerSchema';
import type {Balance} from './worldSchema';
import type {RulerCatalog} from './rulerSchema';
export let eventsCatalog=rawEvents as EventsCatalog;
export let goalCatalog=rawGoals as unknown as GoalCatalog;
export let interiorBalance=rawInterior as InteriorBalance;
export let knowledge=rawKnowledge as Knowledge;
export let identity=rawIdentity as Identity;
export let aiBalance=rawAi as unknown as AiBalance;
export let diplomacyBalance=rawDiplomacy as unknown as DiplomacyBalance;
export let balance=rawBalance as unknown as Balance;
const fullRulers=mergeCourt(rawRulers,rawCourt);
export let rulerCatalog=fullRulers as unknown as RulerCatalog;
export let militaryBalance=rawMilitary as unknown as MilitaryBalance;
export function validateScenarioData(){const population=balanceSchema.parse(rawBalance).population;if(population.needBasket.some(item=>!rawBalance.goods.some(g=>g.id===item.good)))throw new Error('Invalid population need basket');return {goals:goalCatalogSchema.parse(rawGoals),events:eventsCatalogSchema.parse(rawEvents),interior:interiorBalanceSchema.parse(rawInterior),knowledge:knowledgeSchema.parse(rawKnowledge),identity:identitySchema.parse(rawIdentity),ai:aiBalanceSchema.parse(rawAi),diplomacy:diplomacyBalanceSchema.parse(rawDiplomacy),military:militaryBalanceSchema.parse(rawMilitary),balance:balanceSchema.parse(rawBalance),rulers:rulerCatalogSchema.parse(fullRulers)};}
/** Härskarlistan utan hov, som kampanjer från 0.4 och äldre har med sig. */
export const rulersBeforeCourt=()=>rulerCatalogSchema.parse(rawRulers);
export async function fingerprint(input:unknown):Promise<string>{const bytes=new TextEncoder().encode(JSON.stringify(input));const digest=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(digest)].map((value)=>value.toString(16).padStart(2,'0')).join('');}

/** UI imports are live bindings; the worker receives an independently validated scenario. */
export function activateScenario(value:ReturnType<typeof validateScenarioData>){
 eventsCatalog=value.events;goalCatalog=value.goals;interiorBalance=value.interior;knowledge=value.knowledge;identity=value.identity;
 aiBalance=value.ai;diplomacyBalance=value.diplomacy;balance=value.balance;rulerCatalog=value.rulers;militaryBalance=value.military;
}
