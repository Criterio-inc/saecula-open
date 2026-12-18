/** Stable weighted graph search. Costs and access rules belong to the caller. */
export function findPath(start:string,target:string,neighbors:(id:string)=>readonly string[],cost:(from:string,to:string)=>number,allowed:(id:string)=>boolean=()=>true):string[]|null {
  if(start===target)return [];
  if(!allowed(target))return null;
  const distances=new Map<string,number>([[start,0]]),previous=new Map<string,string>(),done=new Set<string>();
  // Min-heap on (distance, id): the same visiting order as sorting the open set, without the quadratic sort.
  const heap:[number,string][]=[[0,start]];
  const less=(a:[number,string],b:[number,string])=>a[0]<b[0]||(a[0]===b[0]&&a[1].localeCompare(b[1])<0);
  const push=(item:[number,string])=>{heap.push(item);let i=heap.length-1;while(i>0){const p=(i-1)>>1;if(!less(heap[i]!,heap[p]!))break;[heap[i],heap[p]]=[heap[p]!,heap[i]!];i=p;}};
  const pop=()=>{const top=heap[0]!,last=heap.pop()!;if(heap.length){heap[0]=last;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<heap.length&&less(heap[l]!,heap[m]!))m=l;if(r<heap.length&&less(heap[r]!,heap[m]!))m=r;if(m===i)break;[heap[i],heap[m]]=[heap[m]!,heap[i]!];i=m;}}return top;};
  while(heap.length){const [distance,current]=pop();if(done.has(current)||distance!==distances.get(current))continue;done.add(current);
    if(current===target){const route:string[]=[];let id=target;while(id!==start){route.push(id);id=previous.get(id)!;}return route.reverse();}
    for(const next of [...neighbors(current)].sort()){if(!allowed(next))continue;const weight=cost(current,next);if(!Number.isFinite(weight)||weight<=0)continue;const candidate=distance+weight;if(candidate<(distances.get(next)??Infinity)){distances.set(next,candidate);previous.set(next,current);push([candidate,next]);}}
  }
  return null;
}
