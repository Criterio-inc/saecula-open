import type {World,Balance} from '../../../data/worldSchema';
import type {MilitaryTopology} from '../military/topology';
import {findPath} from '../../pathfinding';
import {memo} from '../../memo';
export function tradeWar(world:World,a:string,b:string){if(a===b)return false;return world.military.hostilities.some(pair=>pair.includes(a)&&pair.includes(b))||Object.values(world.diplomacy.wars).some(w=>!w.ended&&(w.attackers.includes(a)&&w.defenders.includes(b)||w.attackers.includes(b)&&w.defenders.includes(a)));}
/** A fresh snapshot for a single query/day, never a persistent world cache. */
export function marketNetwork(world:World){
 const enemies=new Map<string,Set<string>>(),access=new Map<string,Set<string>>(),fleets=new Map<string,Set<string>>();
 const add=(map:Map<string,Set<string>>,a:string,b:string)=>{const values=map.get(a)??new Set<string>();values.add(b);map.set(a,values);};
 for(const [a,b] of world.military.hostilities){if(a!==b){add(enemies,a,b);add(enemies,b,a);}}
 for(const w of Object.values(world.diplomacy.wars))if(!w.ended)for(const a of w.attackers)for(const b of w.defenders)if(a!==b){add(enemies,a,b);add(enemies,b,a);}
 for(const t of world.diplomacy.treaties)if(t.type==='access')add(access,t.a,t.b);
 for(const f of Object.values(world.military.formations))if(f.kind==='fleet'&&!f.recruitDays&&f.units.some(u=>u.strength>0))add(fleets,f.location,f.owner);
 return {enemies,access,fleets};
}
export function marketAccess(world:World,topology:MilitaryTopology,seller:string,buyer:string,network=memo(world,'marketNetwork',()=>marketNetwork(world))){
 const hostile=new Set([...(network.enemies.get(seller)??[]),...(network.enemies.get(buyer)??[])]),allowed=new Map<string,boolean>();
 const node=(id:string)=>{if(allowed.has(id))return allowed.get(id)!;const owner=world.ownership[id],value=topology.sea.has(id)?![...(network.fleets.get(id)??[])].some(owner=>hostile.has(owner)):Boolean(owner&&world.military.controllers[id]===owner&&!hostile.has(owner)&&(owner===seller||owner===buyer||network.access.get(seller)?.has(owner)));allowed.set(id,value);return value;};
 const edge=(a:string,b:string)=>node(a)&&node(b)&&!(topology.sea.has(a)&&world.military.blockades[b]?.length)&&!(topology.sea.has(b)&&world.military.blockades[a]?.length);
 return {node,edge,hostile};
}
export function marketNodeAllowed(world:World,topology:MilitaryTopology,id:string,seller:string,buyer:string){return marketAccess(world,topology,seller,buyer).node(id);}
export function marketEdgeAllowed(world:World,topology:MilitaryTopology,a:string,b:string,seller:string,buyer:string){return marketAccess(world,topology,seller,buyer).edge(a,b);}
export function marketEdgeDays(topology:MilitaryTopology,b:Balance,a:string,c:string){const x=topology.point(a),y=topology.point(c),sea=topology.sea.has(a)||topology.sea.has(c);return Math.max(1,Math.ceil(Math.hypot(x[0]-y[0],x[1]-y[1])/(sea?b.market.seaKmPerDay:b.market.landKmPerDay)));}
export function marketRoute(world:World,b:Balance,topology:MilitaryTopology,from:string,to:string,seller:string,buyer:string){
 return memo(world,`marketRoute:${from}:${to}:${seller}:${buyer}`,()=>uncachedMarketRoute(world,b,topology,from,to,seller,buyer));
}
function uncachedMarketRoute(world:World,b:Balance,topology:MilitaryTopology,from:string,to:string,seller:string,buyer:string){
 if(from===to||tradeWar(world,seller,buyer))return null;
 const access=marketAccess(world,topology,seller,buyer);
 const path=findPath(from,to,id=>topology.sea.has(id)?[...topology.sea.get(id)!.neighbors,...topology.sea.get(id)!.coasts]:[...topology.landNeighbors(id),...(topology.coastNodes.get(id)??[])],(a,c)=>access.edge(a,c)?marketEdgeDays(topology,b,a,c):Infinity,access.node);
 if(!path)return null;const route=path[0]===from?path:[from,...path];let distance=0,days=0;for(let i=1;i<route.length;i++){const a=topology.point(route[i-1]!),c=topology.point(route[i]!);distance+=Math.hypot(a[0]-c[0],a[1]-c[1]);days+=marketEdgeDays(topology,b,route[i-1]!,route[i]!);}
 return {route,distance,days,sea:route.some(id=>topology.sea.has(id))};
}
