import {findPath} from '../../pathfinding';
import {movementDays,isAccessible,blockedEdge} from './rules';
import type {LandTopology} from './topology';
import type {World} from '../../../data/worldSchema';
import type {Formation,MilitaryBalance} from '../../../data/militarySchema';
/** Snabbaste väg och restid. Samma uträkning används av ordern och av förhandsvisningen på kartan. */
export function planMarch(world:World,formation:Formation,targetId:string,balance:MilitaryBalance,topology:LandTopology,seaNeighbors:(id:string)=>readonly string[]=()=>[]):{route:string[];days:number}|null{
  const land=formation.kind==='army',player=formation.owner;
  const route=findPath(formation.location,targetId,(id)=>land?topology.landNeighbors(id):seaNeighbors(id),(from,to)=>land&&blockedEdge(world,formation,from,to,topology)?Infinity:movementDays(world,formation,from,to,balance,topology),(id)=>!land||isAccessible(world,player,id));
  if(!route)return null;let days=0,from=formation.location;for(const id of route){days+=movementDays(world,formation,from,id,balance,topology);from=id;}
  return {route,days};
}
/** Dagar kvar av en marsch som redan pågår. */
export function marchDaysLeft(world:World,formation:Formation,balance:MilitaryBalance,topology:LandTopology){
  let days=formation.remainingDays;for(let i=1;i<formation.route.length;i++)days+=movementDays(world,formation,formation.route[i-1]!,formation.route[i]!,balance,topology);return days;
}
