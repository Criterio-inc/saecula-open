import type { Province } from '../data/mapSchema';
import type { Point } from '../sim/geometry';
import { createSpatialIndex } from '../sim/spatialIndex';

const segments = new WeakMap<Province[],{points:[Point,Point];from:string;to:string|null}[]>();

/** Rebuilds visible ownership boundaries from current owners, not cached colors. */
export function ownershipBorders(provinces: Province[], ownership: Record<string, string | null>): [Point, Point][] {
  let cached=segments.get(provinces);
  if(cached) return cached.filter((segment)=>(ownership[segment.from]??null)!==(segment.to ? ownership[segment.to]??null : null)).map((segment)=>segment.points);
  const index=createSpatialIndex(provinces);
  cached=[];
  for (const province of provinces) if (province.kind === 'land') {
    for (const polygon of province.geometry) for (const ring of polygon) for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i]!, b = ring[i + 1]!;
      const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(length<0.001) continue;
      const midpoint:Point=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      const dx=-(b[1]-a[1])/length*0.03,dy=(b[0]-a[0])/length*0.03;
      const adjacent=[index.at([midpoint[0]+dx,midpoint[1]+dy],province),index.at([midpoint[0]-dx,midpoint[1]-dy],province)].find((candidate)=>candidate?.kind==='land');
      cached.push({points:[a,b],from:province.id,to:adjacent?.id??null});
    }
  }
  segments.set(provinces,cached);
  return cached.filter((segment)=>(ownership[segment.from]??null)!==(segment.to ? ownership[segment.to]??null : null)).map((segment)=>segment.points);
}

/** Bara gränser mellan två landprovinser med olika ägare; kusten ritas redan i kartbordets grundbild. */
export function realmBorders(provinces: Province[], ownership: Record<string, string | null>): [Point, Point][] {
  ownershipBorders(provinces, ownership);
  return segments.get(provinces)!.filter((segment)=>segment.to!==null&&(ownership[segment.from]??null)!==(ownership[segment.to]??null)).map((segment)=>segment.points);
}
