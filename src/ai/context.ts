import type {World,Scenario} from '../data/worldSchema';
import {memo} from '../sim/memo';
import type {Formation} from '../data/militarySchema';
import type {AiReason,AiCategory} from '../data/aiSchema';
import type {SimCommand,SimResponse} from '../sim/protocol';
import type {MilitaryTopology} from '../sim/systems/military/topology';
import {allMilitaryMaintenance,strength,engaged,isAccessible,blockedEdge,movementDays} from '../sim/systems/military/rules';
import {economyBreakdown} from '../sim/systems/economy';
import {activeWars,sameWarSide} from '../sim/systems/diplomacy/rules';
import {findPath} from '../sim/pathfinding';
export type GameOrder=Exclude<SimCommand,{type:'loadCampaign'|'initialize'|'inspect'|'restore'|'advanceDays'|'timeControl'|'chooseCountry'|'setOwner'|'beginExercise'|'setAiMode'|'respondAiOffer'}>;
export type ErrorCode=Extract<SimResponse,{type:'error'}>['code'];
export type IssueOrder=(actor:string,order:GameOrder)=>ErrorCode|null;
export interface Candidate {action:string;category:AiCategory;score:number;target:string|null;reasons:AiReason[];order:GameOrder}
export interface AiContext {world:World;scenario:Scenario;topology:MilitaryTopology;owned:Map<string,string[]>;forces:Map<string,Formation[]>;at:Map<string,Formation[]>;wars:ReturnType<typeof activeWars>;upkeep:ReturnType<typeof allMilitaryMaintenance>;financeQuotes:Map<string,ReturnType<typeof economyBreakdown>>}
export function context(world:World,scenario:Scenario,topology:MilitaryTopology):AiContext {
 const owned=new Map<string,string[]>(),forces=new Map<string,Formation[]>(),at=new Map<string,Formation[]>();
 for(const [id,owner] of Object.entries(world.ownership))if(owner){const list=owned.get(owner)??[];list.push(id);owned.set(owner,list);}
 for(const f of Object.values(world.military.formations)){const list=forces.get(f.owner)??[];list.push(f);forces.set(f.owner,list);const occupants=at.get(f.location)??[];occupants.push(f);at.set(f.location,occupants);}
 return {world,scenario,topology,owned,forces,at,financeQuotes:new Map(),wars:activeWars(world),upkeep:allMilitaryMaintenance(world,scenario.military)};
}
export function homeProvince(ctx:AiContext,id:string){const own=ctx.owned.get(id)??[],known=ctx.topology.map.capitals.find((c)=>c.countryId===id&&own.includes(c.provinceId));if(known)return {home:known.provinceId,homeSource:'capital' as const};const sorted=[...own].sort((a,b)=>development(ctx,b)-development(ctx,a)||a.localeCompare(b));return {home:sorted[0]??null,homeSource:sorted.length?'model' as const:'none' as const};}
export function development(ctx:AiContext,id:string){const d=ctx.world.provinces[id]?.development;return d?d.tax+d.production+d.manpower:0;}
export function ownForces(ctx:AiContext,id:string){return ctx.forces.get(id)??[];}
export function ready(ctx:AiContext,f:Formation){return !f.recruitDays&&!f.remainingDays&&!f.embarkedOn&&!f.retreating&&!engaged(ctx.world,f.id)&&strength(f)>0;}
export function armyStrength(ctx:AiContext,id:string){return ownForces(ctx,id).filter((f)=>f.kind==='army').reduce((n,f)=>n+strength(f),0);}
export function enemies(ctx:AiContext,id:string){return new Set([...ctx.world.military.hostilities.filter((p)=>p.includes(id)).map((p)=>p[0]===id?p[1]:p[0]),...ctx.wars.flatMap((w)=>w.attackers.includes(id)?w.defenders:w.defenders.includes(id)?w.attackers:[])]);}
export function distance(ctx:AiContext,a:string,b:string){const x=ctx.topology.point(a),y=ctx.topology.point(b);return x&&y?Math.hypot(x[0]-y[0],x[1]-y[1]):Infinity;}
export function localStrength(ctx:AiContext,actor:string,location:string,enemy=false){return (ctx.at.get(location)??[]).filter((f)=>f.kind==='army'&&!f.recruitDays&&!f.embarkedOn&&(enemy?ctx.world.military.hostilities.some((p)=>p.includes(actor)&&p.includes(f.owner)):sameWarSide(ctx.world,actor,f.owner))).reduce((n,f)=>n+strength(f)*(.5+f.morale/200),0);}
export function route(ctx:AiContext,f:Formation,target:string){return memo(ctx.world,`route:${f.id}:${f.location}:${target}`,()=>{const land=f.kind==='army';return findPath(f.location,target,(id)=>land?ctx.topology.landNeighbors(id):ctx.topology.sea.get(id)?.neighbors??[],(a,b)=>land&&blockedEdge(ctx.world,f,a,b,ctx.topology)?Infinity:movementDays(ctx.world,f,a,b,ctx.scenario.military,ctx.topology),(id)=>!land||isAccessible(ctx.world,f.owner,id));});}
/** Same reachability as route(), computed once per formation and moment instead of one full search per target. */
export function reachable(ctx:AiContext,f:Formation,target:string){if(target===f.location)return true;return memo(ctx.world,`reach:${f.id}:${f.location}`,()=>{const land=f.kind==='army',seen=new Set<string>([f.location]),queue=[f.location];
  while(queue.length){const current=queue.pop()!;for(const next of land?ctx.topology.landNeighbors(current):ctx.topology.sea.get(current)?.neighbors??[]){if(seen.has(next)||(land&&!isAccessible(ctx.world,f.owner,next)))continue;const weight=land&&blockedEdge(ctx.world,f,current,next,ctx.topology)?Infinity:movementDays(ctx.world,f,current,next,ctx.scenario.military,ctx.topology);if(!Number.isFinite(weight)||weight<=0)continue;seen.add(next);queue.push(next);}}
  return seen;}).has(target);}
export function finances(ctx:AiContext,id:string){let quote=ctx.financeQuotes.get(id);if(!quote){quote=economyBreakdown(ctx.world,id,ctx.scenario.balance,ctx.scenario.military,ctx.upkeep[id]??{army:0,fleet:0,fort:0},ctx.scenario.diplomacy);ctx.financeQuotes.set(id,quote);}return quote;}
export function candidate(action:string,category:AiCategory,target:string|null,order:GameOrder,reasons:AiReason[]):Candidate{return {action,category,target,order,reasons,score:Math.round(reasons.reduce((sum,r)=>sum+r.value,0)*100)/100};}
export function order(type:GameOrder['type'],fields:Record<string,unknown>={}):GameOrder{return {id:1,type,...fields} as GameOrder;}
export function choose(candidates:Candidate[],minimum:number){return [...candidates].filter((c)=>c.score>=minimum).sort((a,b)=>b.score-a.score||a.action.localeCompare(b.action)||(a.target??'').localeCompare(b.target??''))[0];}
export function record(ctx:AiContext,actor:string,chosen:Candidate|undefined,candidates:Candidate[],result:string){const ai=ctx.world.ai;ai.totals.decisions++;if(chosen){ai.totals.orders++;if(result!=='OK'){ai.totals.failedOrders++;const key=`${chosen.action}:${result}`;ai.totals.failureReasons[key]=(ai.totals.failureReasons[key]??0)+1;}}const state=ai.countries[actor]!;state.lastDecision=ctx.world.date;state.lastAction=chosen?.action??'wait';ai.log.push({id:ai.nextId++,date:ctx.world.date,countryId:actor,action:chosen?.action??'wait',category:chosen?.category??'wait',target:chosen?.target??null,score:chosen?.score??0,reasons:chosen?.reasons??[{key:'patience',value:0}],candidates:[...candidates].sort((a,b)=>b.score-a.score).slice(0,12).map(({action,category,score,target})=>({action,category,score,target})),order:chosen?JSON.stringify(chosen.order):'',result});ai.log=ai.log.slice(-ctx.scenario.ai.logLimit);ai.revision++;}
