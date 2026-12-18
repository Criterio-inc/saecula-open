import type { ReturnTypeOfCatalog } from './catalogTypes';
export function uniqueSourceLinks(ids:string[],sources:ReturnTypeOfCatalog['sources']) {
  const seen=new Set<string>();
  return ids.flatMap((id)=>{
    const source=sources.find((item)=>item.id===id);
    if(!source||seen.has(source.url)) return [];
    seen.add(source.url);return [source];
  });
}
