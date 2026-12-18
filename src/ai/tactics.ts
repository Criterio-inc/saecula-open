import type {AiContext,Candidate} from './context';
import {candidate,order,ownForces,ready,route,reachable,distance,enemies,localStrength} from './context';
import {strength,supplyCapacity,engaged,transportCapacity,hostile} from '../sim/systems/military/rules';
import {sameWarSide} from '../sim/systems/diplomacy/rules';
import type {Formation} from '../data/militarySchema';
function friendlyAt(ctx:AiContext,id:string,location:string){return (ctx.at.get(location)??[]).filter((f)=>f.kind==='army'&&!f.embarkedOn&&!f.recruitDays&&sameWarSide(ctx.world,id,f.owner)).reduce((n,f)=>n+strength(f),0);}
function safeDestination(ctx:AiContext,f:Formation,p:string){const hostilePower=localStrength(ctx,f.owner,p,true),ours=localStrength(ctx,f.owner,p)+strength(f);return ours>=hostilePower*ctx.scenario.ai.localAttackRatio&&friendlyAt(ctx,f.owner,p)+(f.location===p?0:strength(f))<=supplyCapacity(ctx.world,p,ctx.scenario.military,ctx.topology)*ctx.scenario.ai.supplyFraction;}
function moving(ctx:AiContext,f:Formation,p:string,action:string,score:number):Candidate|undefined{if(p===f.location||!safeDestination(ctx,f,p)||!reachable(ctx,f,p))return;const path=route(ctx,f,p);if(!path?.length||path.some((step)=>localStrength(ctx,f.owner,step,true)*ctx.scenario.ai.localAttackRatio>strength(f)+localStrength(ctx,f.owner,step)))return;return candidate(action,'army',p,order('moveFormation',{formationId:f.id,targetId:p}),[{key:'goal',value:score},{key:'distance',value:-Math.min(20,path.length)}]);}
export function armyCandidates(ctx:AiContext,id:string):Candidate[]{
 const {world,scenario,topology}=ctx,b=scenario.ai,enemy=enemies(ctx,id),forces=ownForces(ctx,id),armies=forces.filter((f)=>f.kind==='army'),home=world.ai.countries[id]?.home,own=ctx.owned.get(id)??[],result:Candidate[]=[];
 const goals=ctx.wars.flatMap((w)=>w.attackers.includes(id)||w.defenders.includes(id)?[w.target,...Object.keys(world.ownership).filter((p)=>{const owner=world.ownership[p];return owner&&enemy.has(owner);})]:[]).filter((p):p is string=>Boolean(p));
 const lost=own.filter((p)=>world.military.controllers[p]!==id),homeThreat=home&&(topology.landNeighbors(home).some((p)=>localStrength(ctx,id,p,true)>0)||localStrength(ctx,id,home,true)>0);
 for(const f of armies){
  if(engaged(world,f.id)&&!f.retreating){const ours=localStrength(ctx,id,f.location),theirs=localStrength(ctx,id,f.location,true);if((f.morale<25||ours<theirs*b.retreatRatio)&&topology.landNeighbors(f.location).some((p)=>world.military.controllers[p]===id))result.push(candidate('retreat','army',f.location,order('retreat',{formationId:f.id}),[{key:'danger',value:150},{key:'strength',value:theirs/Math.max(1,ours)}]));continue;}
  if(!ready(ctx,f))continue;
  const capacity=supplyCapacity(world,f.location,scenario.military,topology),crowding=friendlyAt(ctx,id,f.location)>capacity*b.supplyFraction;
  if(crowding){const refuge=topology.landNeighbors(f.location).filter((p)=>world.military.controllers[p]===id&&safeDestination(ctx,f,p)).sort((a,b)=>supplyCapacity(world,b,scenario.military,topology)-supplyCapacity(world,a,scenario.military,topology)||a.localeCompare(b))[0];if(refuge){const c=moving(ctx,f,refuge,'spreadSupply',140);if(c)result.push(c);continue;}}
  const other=armies.find((g)=>g.id!==f.id&&ready(ctx,g)&&g.location===f.location&&strength(g)+strength(f)<=capacity*b.supplyFraction);
  if(other&&f.id<other.id){result.push(candidate('mergeArmy','army',other.id,order('mergeFormations',{formationId:f.id,otherId:other.id}),[{key:'strength',value:115}]));continue;}
  if(!enemy.size){if(home&&f.location!==home){const c=moving(ctx,f,home,'garrisonHome',15);if(c)result.push(c);}continue;}
  const desired=[...(homeThreat&&home?[home]:[]),...lost,...goals].filter((p,i,all)=>all.indexOf(p)===i&&(world.military.controllers[p]!==id||homeThreat&&p===home)).sort((a,b)=>(a===home?-1:b===home?1:0)||(lost.includes(a)?-1:lost.includes(b)?1:0)||distance(ctx,f.location,a)-distance(ctx,f.location,b)||a.localeCompare(b));
  if(homeThreat&&f.location===home)continue;
  if(desired.includes(f.location)&&hostile(world,id,world.military.controllers[f.location]))continue; // Stay to finish the siege.
  let best:Candidate|undefined;
  for(const target of desired){if(world.military.controllers[target]&&sameWarSide(world,id,world.military.controllers[target]!)&&!(homeThreat&&target===home))continue;const c=moving(ctx,f,target,homeThreat&&target===home?'defendHome':lost.includes(target)?'defendProvince':'besiegeGoal',homeThreat&&target===home?130:lost.includes(target)?110:80+(goals[0]===target?15:0));if(c&&(!best||c.score>best.score))best=c;}
  if(best){result.push(best);continue;}
  // Gather at the strongest ready friendly army when a direct attack is unsafe.
  const rendezvous=armies.filter((g)=>g.id!==f.id&&ready(ctx,g)&&world.military.controllers[g.location]===id).sort((a,b)=>strength(b)-strength(a)||a.id.localeCompare(b.id))[0];if(rendezvous){const c=moving(ctx,f,rendezvous.location,'rallyArmy',50);if(c)result.push(c);}
 }
 return result;
}
function seaDanger(ctx:AiContext,f:Formation,node:string){const opponents=(ctx.at.get(node)??[]).filter((g)=>g.kind==='fleet'&&hostile(ctx.world,f.owner,g.owner)).reduce((n,g)=>n+strength(g),0);return opponents>strength(f)/ctx.scenario.ai.localAttackRatio;}
function seaRoute(ctx:AiContext,f:Formation,target:string){return route(ctx,f,target);}
export function fleetCandidates(ctx:AiContext,id:string):Candidate[]{
 const {world,scenario,topology}=ctx,enemy=enemies(ctx,id),forces=ownForces(ctx,id),fleets=forces.filter((f)=>f.kind==='fleet'),armies=forces.filter((f)=>f.kind==='army'),result:Candidate[]=[];
 const enemiesCoast=[...topology.coastNodes.keys()].filter((p)=>enemy.has(world.ownership[p]??''));
 for(const fleet of fleets){if(engaged(world,fleet.id)&&!fleet.retreating){const foe=(ctx.at.get(fleet.location)??[]).filter((g)=>g.kind==='fleet'&&hostile(world,id,g.owner)).reduce((n,g)=>n+strength(g),0);if((foe>strength(fleet)*1.5||fleet.morale<25)&&(topology.sea.get(fleet.location)?.neighbors.length??0)>0)result.push(candidate('navalRetreat','fleet',fleet.location,order('retreat',{formationId:fleet.id}),[{key:'danger',value:150}]));continue;}if(!ready(ctx,fleet))continue;
  const partner=fleets.find((g)=>g.id!==fleet.id&&ready(ctx,g)&&g.location===fleet.location&&!g.cargo.length&&!fleet.cargo.length);if(partner&&fleet.id<partner.id){result.push(candidate('mergeFleet','fleet',partner.id,order('mergeFormations',{formationId:fleet.id,otherId:partner.id}),[{key:'fleet',value:110}]));continue;}
  const node=topology.sea.get(fleet.location);if(!node)continue;
  if(fleet.cargo.length){const army=world.military.formations[fleet.cargo[0]!]!;const destinations=[...node.coasts].filter((p)=>enemy.has(world.ownership[p]??'')||world.ownership[p]===id&&world.military.controllers[p]!==id).filter((p)=>safeDestination(ctx,army,p));if(destinations[0]){result.push(candidate('landArmy','fleet',destinations[0],order('disembark',{armyId:army.id,targetId:destinations[0]}),[{key:'goal',value:130}]));continue;}
   const choices=enemiesCoast.flatMap((p)=>(topology.coastNodes.get(p)??[]).map((sea)=>({p,sea}))).filter(({p,sea})=>safeDestination(ctx,army,p)&&!seaDanger(ctx,fleet,sea)).map(({p,sea})=>({p,sea,path:seaRoute(ctx,fleet,sea)})).filter((c)=>c.path?.length).sort((a,b)=>a.path!.length-b.path!.length||a.sea.localeCompare(b.sea));const c=choices[0];if(c)result.push(candidate('transportArmy','fleet',c.p,order('moveFormation',{formationId:fleet.id,targetId:c.sea}),[{key:'goal',value:105},{key:'distance',value:-c.path!.length*scenario.ai.transportDistanceWeight}]));else{const own=node.coasts.find((p)=>world.ownership[p]===id);if(own)result.push(candidate('returnCargo','fleet',own,order('disembark',{armyId:army.id,targetId:own}),[{key:'home',value:60}]));else{const homeSea=[...topology.coastNodes.entries()].filter(([p])=>world.ownership[p]===id).flatMap(([,nodes])=>nodes).map((sea)=>({sea,path:seaRoute(ctx,fleet,sea)})).filter((c)=>c.path?.length).sort((a,b)=>a.path!.length-b.path!.length||a.sea.localeCompare(b.sea))[0];if(homeSea)result.push(candidate('returnFleet','fleet',homeSea.sea,order('moveFormation',{formationId:fleet.id,targetId:homeSea.sea}),[{key:'home',value:60}]));}}continue;
  }
  if(!enemy.size)continue;
  const capacity=transportCapacity(fleet,scenario.military),cargo=armies.find((a)=>ready(ctx,a)&&strength(a)<=capacity&&node.coasts.includes(a.location)&&enemiesCoast.some((p)=>!reachable(ctx,a,p)));
  if(cargo){result.push(candidate('embarkArmy','fleet',cargo.id,order('embark',{armyId:cargo.id,fleetId:fleet.id}),[{key:'fleet',value:100}]));continue;}
  // Sail to a coastal army that needs sea access when the fleet has room.
  if(capacity){const waiting=armies.filter((a)=>ready(ctx,a)&&strength(a)<=capacity&&topology.coastNodes.has(a.location)&&enemiesCoast.some((p)=>!reachable(ctx,a,p)));let choice:{sea:string;path:string[]}|undefined;for(const a of waiting)for(const sea of topology.coastNodes.get(a.location)??[]){const path=seaRoute(ctx,fleet,sea);if(path?.length&&(!choice||path.length<choice.path.length))choice={sea,path};}if(choice&&!seaDanger(ctx,fleet,choice.sea)){result.push(candidate('collectArmy','fleet',choice.sea,order('moveFormation',{formationId:fleet.id,targetId:choice.sea}),[{key:'fleet',value:85},{key:'distance',value:-choice.path.length}]));continue;}}
  const warships=fleet.units.some((u)=>u.type!=='transport'&&u.strength>0);if(!warships)continue;
  const targets=[...topology.sea.values()].filter((n)=>n.coasts.some((p)=>enemy.has(world.ownership[p]??''))||(ctx.at.get(n.id)??[]).some((g)=>g.kind==='fleet'&&hostile(world,id,g.owner))).filter((n)=>!seaDanger(ctx,fleet,n.id));
  if(targets.some((n)=>n.id===fleet.location)){if(!fleet.blockading)result.push(candidate('blockadeCoast','fleet',fleet.location,order('blockade',{formationId:fleet.id,enabled:true}),[{key:'fleet',value:75}]));continue;}
  const target=targets.map((n)=>({node:n,path:seaRoute(ctx,fleet,n.id)})).filter((c)=>c.path?.length).sort((a,b)=>a.path!.length-b.path!.length||a.node.id.localeCompare(b.node.id))[0];if(target)result.push(candidate('patrolEnemyCoast','fleet',target.node.id,order('moveFormation',{formationId:fleet.id,targetId:target.node.id}),[{key:'fleet',value:70},{key:'distance',value:-target.path!.length}]));
 }
 return result;
}
