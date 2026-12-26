import type {World,Scenario} from '../data/worldSchema';
import type {MilitaryTopology} from '../sim/systems/military/topology';
import {context,choose,record,homeProvince,type IssueOrder} from './context';
import {strategicCandidates} from './strategy';
import {armyCandidates,fleetCandidates} from './tactics';
import {daysBetween} from '../sim/systems/diplomacy/rules';
/** Varje rike har sin egen rådsdag i månaden. Förr fattade alla sina beslut den 1:a, och då började alla krig samma dag. */
export function councilDay(id:string,seed:number){let h=seed>>>0;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619);return 1+((h>>>0)%28);}
export function aiDay(world:World,scenario:Scenario,topology:MilitaryTopology,issue:IssueOrder){
 if(!world.ai.enabled||world.military.exercise)return;
 const today=Number(world.date.slice(8)),councils=new Set(Object.keys(world.countries).filter(id=>councilDay(id,world.seed)===today)),monthly=councils.size>0,tactical=!world.ai.lastTactical||daysBetween(world.ai.lastTactical,world.date)>=scenario.ai.tacticalIntervalDays;if(!monthly&&!tactical)return;
 let ctx=context(world,scenario,topology);const countries=[...new Set([...ctx.owned.keys(),...ctx.forces.keys(),...Object.keys(world.countries).filter(id=>world.countries[id]!.loans>0||Object.values(world.countries[id]!.advisors).some(Boolean))])].filter((id)=>Boolean(world.countries[id])&&(world.ai.spectator||id!==world.playerId)).sort();
 // A deterministic monthly rotation avoids always giving alphabetic leaders the
 // first opportunity. It reads no hidden resource or unseeded random source.
 const shift=(Number(world.date.slice(0,4))*12+Number(world.date.slice(5,7))+world.seed)%Math.max(1,countries.length),ordered=[...countries.slice(shift),...countries.slice(0,shift)];
 for(const id of ordered){if(!tactical&&!councils.has(id))continue;Object.assign(world.ai.countries[id]!,homeProvince(ctx,id));const used=new Set<string>();
  if(councils.has(id))for(let i=0;i<scenario.ai.strategicOrdersPerMonth;i++){
   const candidates=strategicCandidates(ctx,id).filter((c)=>!used.has(`${c.action}:${c.target}`)),chosen=choose(candidates,scenario.ai.minimumScore);if(!chosen){if(!i)record(ctx,id,undefined,candidates,'WAIT');break;}
   used.add(`${chosen.action}:${chosen.target}`);const result=issue(id,chosen.order);record(ctx,id,chosen,candidates,result??'OK');if(chosen.action==='declareBorderWar'&&!result){world.ai.countries[id]!.lastWar=world.date;world.ai.countries[id]!.target=chosen.target;world.ai.countries[id]!.intent='campaign';}ctx=context(world,scenario,topology);
  }
  if(tactical&&ctx.owned.has(id))for(let i=0;i<scenario.ai.tacticalOrdersPerCountry;i++){
   const candidates=[...armyCandidates(ctx,id),...fleetCandidates(ctx,id)].filter((c)=>!used.has(`${c.action}:${c.order.type==='mergeFormations'?c.order.formationId:c.target}`)),chosen=choose(candidates,scenario.ai.minimumScore);if(!chosen)break;
   used.add(`${chosen.action}:${chosen.order.type==='mergeFormations'?chosen.order.formationId:chosen.target}`);const result=issue(id,chosen.order);record(ctx,id,chosen,candidates,result??'OK');ctx=context(world,scenario,topology);
  }
 }
 if(tactical)world.ai.lastTactical=world.date;
}
