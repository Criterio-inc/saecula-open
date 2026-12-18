export interface LabelRect { x:number;y:number;width:number;height:number }
export interface LabelCandidate { id:string;rect:LabelRect;priority:number }
export function overlaps(a:LabelRect,b:LabelRect,padding=5):boolean {
  return a.x<b.x+b.width+padding&&a.x+a.width+padding>b.x&&a.y<b.y+b.height+padding&&a.y+a.height+padding>b.y;
}
/** All label layers share one screen-space budget, including UI exclusion zones. */
export function placeLabels(candidates:LabelCandidate[],viewport:LabelRect,reserved:LabelRect[]=[]):Set<string> {
  const occupied=[...reserved],visible=new Set<string>();
  for(const candidate of [...candidates].sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id))) {
    const box=candidate.rect;
    if(box.x<viewport.x||box.y<viewport.y||box.x+box.width>viewport.x+viewport.width||box.y+box.height>viewport.y+viewport.height||occupied.some((other)=>overlaps(box,other))) continue;
    occupied.push(box);visible.add(candidate.id);
  }
  return visible;
}
export function shortMapName(name:string):string {return name.split(' (')[0]!.split(':')[0]!.trim();}

/** Presentation density only; the full world remains available through inspection. */
export function mapDetailLevel(relativeZoom:number):'overview'|'regional'|'detail' {
  return relativeZoom<2.5?'overview':relativeZoom<5?'regional':'detail';
}

/** Keep reconstruction notes in inspection panels, rather than treating them as place names. */
export function provinceMapName(name:string):string|null {
 if(/kärn|kronkomplex|källområde|gränsskiss|ytterområde|komposit|core|source area|border sketch|outer territor/i.test(name))return null;
 return shortMapName(name).replace(/\s*[·]\s*\d+$/, '');
}
