import type {AtlasMap,Province} from '../../../data/mapSchema';
import {contains,centroid,multiArea,geometryBounds,type Point,type MultiPolygon} from '../../geometry';
import {createSpatialIndex} from '../../spatialIndex';
export interface SeaNode {id:string;zoneId:string;basin:number;part:number;geometry:MultiPolygon;center:Point;neighbors:string[];coasts:string[]}
function representative(geometry:MultiPolygon):Point {
  const largest=[...geometry].sort((a,b)=>multiArea([b])-multiArea([a]))[0]!,center=centroid(largest[0]!);
  if(contains(center,geometry))return center;
  const box=geometryBounds([largest]);for(let i=1;i<20;i++)for(let j=1;j<20;j++){const p:Point=[box[0]+(box[2]-box[0])*i/20,box[1]+(box[3]-box[1])*j/20];if(contains(p,geometry))return p;}
  return [...largest[0]![0]!];
}
/** Landskap, sund och floder. Räcker för marscher på land och är billig nog att bygga på skärmsidan. */
export class LandTopology {
  readonly provinces:Map<string,Province>;
  private readonly straits:Set<string>;
  constructor(readonly map:AtlasMap){this.provinces=new Map(map.provinces.map((p)=>[p.id,p]));this.straits=new Set(map.crossings.flatMap((crossing)=>[`${crossing.from}:${crossing.to}`,`${crossing.to}:${crossing.from}`]));}
  point(id:string):Point {return this.provinces.get(id)?.center??[0,0];}
  landNeighbors(id:string){return this.provinces.get(id)?.neighbors.filter((next)=>this.provinces.get(next)?.kind==='land')??[];}
  isStrait(from:string,to:string){return this.straits.has(`${from}:${to}`);}
  crossesRiver(from:string,to:string){
    const a=this.point(from),b=this.point(to);const cross=(p:Point,q:Point,r:Point)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
    return this.map.rivers.some((line)=>line.some((c,i)=>{const d=line[i+1];return d&&cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;}));
  }
}
export class MilitaryTopology extends LandTopology {
  readonly sea=new Map<string,SeaNode>();
  readonly coastNodes=new Map<string,string[]>();
  constructor(map:AtlasMap){
    super(map);
    // The generated polygons are already clipped to physical water masks. Classify
    // each existing piece instead of clipping coincident boundaries a second time.
    for(const province of map.provinces)if(province.kind==='sea')for(let part=0;part<province.geometry.length;part++){
      const polygon=province.geometry[part]!;if(multiArea([polygon])<1)continue;const geometry=[polygon],point=representative(geometry),basin=map.seaMask.findIndex((mask)=>contains(point,[mask]));if(basin<0)throw new Error(`Sea piece outside physical masks: ${province.id}`);
      const id=`${province.id}@${basin}@${part}`;this.sea.set(id,{id,zoneId:province.id,basin,part,geometry,center:point,neighbors:[],coasts:[]});
    }
    const nodes=[...this.sea.values()],seaIndex=createSpatialIndex(nodes),landIndex=createSpatialIndex(map.provinces.filter((p)=>p.kind==='land'));
    for(const node of nodes)for(const polygon of node.geometry)for(const ring of polygon)for(let i=0;i<ring.length-1;i++){
      const a=ring[i]!,b=ring[i+1]!,length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(length<.001)continue;
      const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dx=-(b[1]-a[1])/length*.03,dy=(b[0]-a[0])/length*.03;
      for(const p of [[mx+dx,my+dy],[mx-dx,my-dy]] as Point[]){const other=seaIndex.at(p,node);if(other&&other.basin===node.basin){if(!node.neighbors.includes(other.id))node.neighbors.push(other.id);if(!other.neighbors.includes(node.id))other.neighbors.push(node.id);}const land=landIndex.at(p);if(land&&!node.coasts.includes(land.id))node.coasts.push(land.id);}
    }
    for(const node of nodes){node.neighbors.sort();node.coasts.sort();for(const id of node.coasts){const list=this.coastNodes.get(id)??[];list.push(node.id);this.coastNodes.set(id,list);}}
    for(const list of this.coastNodes.values())list.sort();
  }
  override point(id:string):Point {return this.sea.get(id)?.center??super.point(id);}
}
const cache=new WeakMap<AtlasMap,MilitaryTopology>();
export function topologyFor(map:AtlasMap){let topology=cache.get(map);if(!topology){topology=new MilitaryTopology(map);cache.set(map,topology);}return topology;}
