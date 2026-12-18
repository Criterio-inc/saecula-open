import { contains,geometryBounds,type Point,type MultiPolygon } from './geometry';

/** Static geometry index; no ownership, simulation rules or browser dependencies. */
export function createSpatialIndex<T extends { geometry:MultiPolygon }>(items:readonly T[],cellSize=200) {
  const grid=new Map<string,{item:T;geometry:MultiPolygon;bounds:[number,number,number,number]}[]>();
  for(const item of items) for(const polygon of item.geometry) {
    const geometry:MultiPolygon=[polygon];
    const bounds=geometryBounds(geometry);
    const [minX,minY,maxX,maxY]=bounds;
    const entry={item,geometry,bounds};
    for(let x=Math.floor(minX/cellSize);x<=Math.floor(maxX/cellSize);x++) for(let y=Math.floor(minY/cellSize);y<=Math.floor(maxY/cellSize);y++) {
      const key=`${x}:${y}`;const bucket=grid.get(key) ?? [];bucket.push(entry);grid.set(key,bucket);
    }
  }
  return {
    at(point:Point,exclude?:T):T|undefined {
      return grid.get(`${Math.floor(point[0]/cellSize)}:${Math.floor(point[1]/cellSize)}`)?.find((entry)=>entry.item!==exclude&&point[0]>=entry.bounds[0]&&point[0]<=entry.bounds[2]&&point[1]>=entry.bounds[1]&&point[1]<=entry.bounds[3]&&contains(point,entry.geometry))?.item;
    },
  };
}
