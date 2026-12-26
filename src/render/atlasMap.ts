import type {MilitaryState,Navigation} from '../data/militarySchema';
import { Application, Container, Graphics, Text, type WebGLRenderer } from 'pixi.js';
import type { AtlasMap,Province } from '../data/mapSchema';
import type { Locale } from '../data/schema';
import { contains, geometryBounds, type Point, type MultiPolygon } from '../sim/geometry';
import { provinceColor, type MapMode } from './mapModes';
import { ownershipBorders } from './borders';
import type { CountryRecord } from '../data/countrySchema';
import { multiArea } from '../sim/geometry';
import { mapDetailLevel,provinceMapName,placeLabels,shortMapName,type LabelCandidate } from './labelLayout';

export interface AtlasController {
  updateTradeRoute(points:Point[]):void;
  setReducedMotion(value:boolean):void;
  setExclusions(rectangles:{x:number;y:number;width:number;height:number}[]):void;
  /** Provinser som spelarens öppna riksmål pekar på (bara kartbordet ritar dem). */
  setGoals?(provinceIds:string[]):void;
  /** Årstiden på kartbordet (bara kartbordet ritar den). */
  setDate?(date:string):void;
  update(mode: MapMode, ownership: Record<string, string | null>, selected: string | null, locale: Locale,provinceData?:Province[]): void;
  updateMilitary(state:MilitaryState|null,navigation:Navigation,selectedFormation:string|null,playerId?:string|null):void;
  /** Vägen som den valda hären skulle ta, streckad på kartan. Tom lista tar bort den. */
  setPlan?(points:Point[]):void;
  /** Lugnare kartritning för äldre datorer. Auto byter själv om bilden går för långsamt. */
  setQuality?(value:'auto'|'full'|'simple'):void;
  /** inset: så många pixlar från vänster som är täckta av ett öppet rum. */
  focus(point:Point,inset?:number):void;
  focusCountry(provinceIds:string[]):void;
  zoom(factor: number): void;
  reset(): void;
  dispose(): void;
}
interface Callbacks { select: (id: string | null) => void; hover: (id: string | null) => void; camera: (zoom: number) => void;selectFormation:(id:string)=>void }

export async function createAtlasMap(host: HTMLElement, map: AtlasMap, callbacks: Callbacks,countries:CountryRecord[]=[]): Promise<AtlasController> {
  const app = new Application<WebGLRenderer>();
  await app.init({ preference: 'webgl', background: '#233d50', antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, width: Math.max(host.clientWidth, 1), height: Math.max(host.clientHeight, 1), autoStart: false });
  host.appendChild(app.canvas);
  app.canvas.dataset.renderer = 'webgl';
  const world = new Container(); app.stage.addChild(world);
  const water = new Graphics(); world.addChild(water);
  const land = new Graphics(); world.addChild(land);
  const outlines = new Graphics();
  const seaOutlines = new Graphics();
  const coasts = new Graphics();
  const rivers = new Graphics();
  const boundaries = new Graphics();
  const highlight = new Graphics();
  const labels = new Container();
  const regions = new Container();
  const countryLabels=new Container();
  const forceLayer=new Container();
  const routeLayer=new Graphics();
  const tradeRouteLayer=new Graphics();
  const fortLayer=new Container();
  const markers=new Container();
  const tiles = map.provinces.map((province) => {
    const graphic = new Graphics();
    drawGeometry(graphic, province.geometry, 0xffffff);
    world.addChild(graphic);
    return { province, graphic, bounds: geometryBounds(province.geometry) };
  });
  world.addChild(seaOutlines, outlines, coasts, rivers, boundaries, regions, countryLabels,labels,markers,fortLayer,routeLayer,tradeRouteLayer,forceLayer, highlight);
  drawGeometry(water, map.seaMask, 0x335368);
  drawGeometry(land, map.landMask, 0xc5b38a);
  drawGeometry(land, map.lakes, 0x335368);
  for (const province of map.provinces) for (const polygon of province.geometry) for (const ring of polygon) (province.kind==='land'?outlines:seaOutlines).poly(ring.flat());
  outlines.stroke({ color: 0x473f32, pixelLine:true, alpha: 0.30 });
  seaOutlines.stroke({color:0x90a5aa,pixelLine:true,alpha:0.15});
  for(const polygon of map.landMask)for(const ring of polygon)coasts.poly(ring.flat());
  coasts.stroke({color:0x243e45,pixelLine:true,alpha:0.55});
  for (const line of map.rivers) {
    rivers.moveTo(line[0]![0], line[0]![1]);
    for (const point of line.slice(1)) rivers.lineTo(point[0], point[1]);
  }
  rivers.stroke({ color: 0x538697, pixelLine:true, alpha: 0.55 });
  for (const mountain of map.mountains) {
    const box = geometryBounds(mountain.geometry);
    if (box[2] - box[0] < 400) continue;
    const text = new Text({ text: mountain.name.toLocaleUpperCase(), style: { fontFamily: 'Georgia', fontSize: 9, fill: '#4c5146', letterSpacing: 1, fontStyle: 'italic' } });
    text.anchor.set(0.5); text.position.set((box[0] + box[2]) / 2, (box[1] + box[3]) / 2);
    regions.addChild(text);
  }
  let scale = 1, fitScale = 1, x = 0, y = 0;
  let viewportWidth=Math.max(host.clientWidth,1),viewportHeight=Math.max(host.clientHeight,1);
  let mode: MapMode = 'political';
  let selected: string | null = null;
  let ownership: Record<string, string | null> = {};
  let locale: Locale = 'sv';
  let disposed = false;
  let animation = 0,pendingRender=0,reducedMotion=false;
  let hovered: string | null = null;
  let realmLabels:{label:Text;area:number}[]=[];
  let provinceLabels:{label:Text;id:string;owner:string|null;area:number}[]=[];
  let forceMarkers:{id:string;marker:Container;label:Text;position:Point;offset:number;styleKey:string}[]=[];
  let fortMarkers:Container[]=[];
  const fortsById=new Map<string,{marker:Container;occupied:boolean}>();
  let militaryState:MilitaryState|null=null;
  let navigation:Navigation={};
  let activeFormation:string|null=null;
  let militaryPlayer:string|null=null;
  let markerLabels:{label:Text;marker:Container;countryId:string}[]=[];
  let crossingMarkers:Container[]=[];
  let uiExclusions:{x:number;y:number;width:number;height:number}[]=[];

  function drawGeometry(graphic: Graphics, geometry: MultiPolygon, color: number,alpha=1) {
    for (const polygon of geometry) {
      if (!polygon[0]) continue;
      graphic.poly(polygon[0].flat()).fill({ color,alpha });
      for (const hole of polygon.slice(1)) graphic.poly(hole.flat()).cut();
    }
  }
  function render() {
    if(disposed||pendingRender)return;
    pendingRender=requestAnimationFrame(()=>{pendingRender=0;drawFrame();});
  }
  function drawFrame() {
    if (disposed) return;
    if(pendingRender){cancelAnimationFrame(pendingRender);pendingRender=0;}
    world.position.set(x, y); world.scale.set(scale);
    const relativeZoom=scale/fitScale,detail=mapDetailLevel(relativeZoom);
    host.dataset.detailLevel=detail;host.dataset.zoom=String(Math.round(relativeZoom*100));
    outlines.alpha=detail==='overview'?.18:detail==='regional'?.45:1;
    seaOutlines.visible=mode==='military'&&detail!=='overview';
    rivers.alpha=detail==='overview'?.3:detail==='regional'?.65:1;
    boundaries.alpha=detail==='detail'?.7:1;
    const labelScale = 1 / Math.max(scale, 0.001);
    for (const child of regions.children) child.scale.set(labelScale);
    for(const child of markers.children) child.scale.set(labelScale);
    for(const marker of fortMarkers)marker.scale.set(labelScale);fortLayer.visible=detail==='detail'||mode==='military';
    for(const item of forceMarkers){item.marker.scale.set(labelScale);item.marker.position.set(item.position[0]+item.offset/scale,item.position[1]);}
    routeLayer.scale.set(1);
    labels.visible = detail==='detail'||Boolean(selected||hovered);
    regions.visible = mode==='terrain' && scale / fitScale < 3 && (host.clientWidth > 600 || scale / fitScale >= 2);
    countryLabels.visible=(mode==='political'||mode==='military')&&detail!=='detail';
    markers.visible=detail!=='overview';
    const candidates:LabelCandidate[]=[];
    const textById=new Map<string,Text>();
    const symbolById=new Map<string,Container>();
    function candidate(id:string,label:Text,px:number,py:number,priority:number) {
      const box=label.getLocalBounds();
      candidates.push({id,rect:{x:px+box.x,y:py+box.y,width:box.width,height:box.height},priority});textById.set(id,label);label.visible=false;
    }
    for(const {label,area} of realmLabels) {
      label.scale.set(labelScale);
      const px=label.x*scale+x,py=label.y*scale+y;
      const fontSize=Math.min(21,Math.max(12,Math.sqrt(area)*scale/20));
      label.style.fontSize=fontSize;
      label.visible=false;
      if(countryLabels.visible&&Math.sqrt(area)*scale>65) candidate(`realm:${label.text}`,label,px,py,100+Math.min(30,Math.log2(area)));
    }
    for(const {label,id,owner,area} of provinceLabels) {
      label.scale.set(labelScale);label.visible=false;
      // Technical unresolved-zone names stay in hover/panel, not over the atlas.
      if(labels.visible&&owner&&(id===selected||id===hovered||detail==='detail'&&Math.sqrt(area)*scale>135)) candidate(`province:${id}`,label,label.x*scale+x,label.y*scale+y,id===selected?170:id===hovered?160:30);
    }
    for(const {label,marker,countryId} of markerLabels) {
      label.visible=false;marker.visible=false;
      if(markers.visible){
        const box=label.getLocalBounds(),id=`capital:${countryId}`;
        candidates.push({id,rect:{x:marker.x*scale+x-6,y:marker.y*scale+y-7,width:box.width+16,height:Math.max(15,box.height+3)},priority:90});
        textById.set(id,label);symbolById.set(id,marker);
      }
    }
    if(regions.visible) for(const child of regions.children) if(child instanceof Text) candidate(`mountain:${child.text}`,child,child.x*scale+x,child.y*scale+y,40);
    for(const item of forceMarkers){
      item.marker.visible=false;item.label.visible=false;
      const force=militaryState?.formations[item.id],related=force&&(force.owner===militaryPlayer||militaryPlayer&&militaryState?.hostilities.some((pair)=>pair.includes(militaryPlayer!)&&pair.includes(force.owner)));
      // At atlas scale retain the player's forces and immediate opponents. Other
      // realms reveal their units when zoomed in or in the explicit military view.
      if(item.id!==activeFormation&&!related&&scale/fitScale<3&&mode!=='military')continue;
      const box=item.label.getLocalBounds(),id=`force:${item.id}`;
      candidates.push({id,rect:{x:item.position[0]*scale+x+item.offset-10,y:item.position[1]*scale+y-13,width:Math.max(21,box.width+23),height:23},priority:item.id===activeFormation?220:related?195:180});textById.set(id,item.label);
    }
    for(const [index,marker] of fortMarkers.entries()){
      marker.visible=false;
      if(fortLayer.visible){const id=`fort:${index}`;candidates.push({id,rect:{x:marker.x*scale+x-9,y:marker.y*scale+y-8,width:19,height:18},priority:65});symbolById.set(id,marker);}
    }
    for(const [index,marker] of crossingMarkers.entries()){
      marker.visible=false;if(detail==='detail'){const id=`crossing:${index}`;candidates.push({id,rect:{x:marker.x*scale+x-4,y:marker.y*scale+y-4,width:8,height:8},priority:15});symbolById.set(id,marker);}
    }
    const visible=placeLabels(candidates,{x:14,y:14,width:Math.max(0,host.clientWidth-28),height:Math.max(0,host.clientHeight-28)},uiExclusions);
    for(const id of visible){const text=textById.get(id);if(text)text.visible=true;const symbol=symbolById.get(id);if(symbol)symbol.visible=true;}
    for(const item of forceMarkers)item.marker.visible=visible.has(`force:${item.id}`);
    host.dataset.visibleLabels=String(visible.size);
    host.dataset.labelLayout=JSON.stringify(candidates.filter(item=>visible.has(item.id)).map(item=>({id:item.id,rect:item.rect})));
    host.dataset.exclusionLayout=JSON.stringify(uiExclusions);
    app.render();
    callbacks.camera(Math.round(scale / fitScale * 100));
  }
  function reset() {
    if (animation) cancelAnimationFrame(animation);
    animation=0;viewportWidth=Math.max(host.clientWidth,1);viewportHeight=Math.max(host.clientHeight,1);
    fitScale = Math.min(viewportWidth / (map.bounds[2] - map.bounds[0]), viewportHeight / (map.bounds[3] - map.bounds[1])) * 0.96;
    scale = fitScale;
    x = viewportWidth / 2 - (map.bounds[0] + map.bounds[2]) / 2 * scale;
    y = viewportHeight / 2 - (map.bounds[1] + map.bounds[3]) / 2 * scale;
    render();
  }
  function resizeViewport(){
    const width=Math.max(host.clientWidth,1),height=Math.max(host.clientHeight,1);
    if(width===viewportWidth&&height===viewportHeight)return;
    if(animation)cancelAnimationFrame(animation);animation=0;
    const relativeZoom=scale/fitScale,centerX=(viewportWidth/2-x)/scale,centerY=(viewportHeight/2-y)/scale;
    app.renderer.resize(width,height);
    fitScale=Math.min(width/(map.bounds[2]-map.bounds[0]),height/(map.bounds[3]-map.bounds[1]))*.96;
    scale=fitScale*relativeZoom;x=width/2-centerX*scale;y=height/2-centerY*scale;
    viewportWidth=width;viewportHeight=height;render();
  }
  function zoomAt(factor: number, anchor: Point) {
    if (animation) cancelAnimationFrame(animation);
    const startScale = scale, startX = x, startY = y;
    const targetScale = Math.max(fitScale * 0.75, Math.min(fitScale * 10, scale * factor));
    const ratio = targetScale / scale;
    const targetX = anchor[0] - (anchor[0] - x) * ratio;
    const targetY = anchor[1] - (anchor[1] - y) * ratio;
    if(reducedMotion){scale=targetScale;x=targetX;y=targetY;animation=0;render();return;}
    const started = performance.now();
    function animate(now: number) {
      if (disposed) return;
      const fraction = Math.min(1, (now - started) / 130);
      const eased = 1 - (1 - fraction) ** 3;
      scale = startScale + (targetScale - startScale) * eased;
      x = startX + (targetX - startX) * eased; y = startY + (targetY - startY) * eased;
      drawFrame();
      if (fraction < 1) animation = requestAnimationFrame(animate); else animation = 0;
    }
    animation = requestAnimationFrame(animate);
  }
  function hit(point: Point): string | null {
    const target: Point = [(point[0] - x) / scale, (point[1] - y) / scale];
    return tiles.find((tile) => target[0] >= tile.bounds[0] && target[0] <= tile.bounds[2] && target[1] >= tile.bounds[1] && target[1] <= tile.bounds[3] && contains(target, tile.province.geometry))?.province.id ?? null;
  }
  function local(event: PointerEvent | WheelEvent): Point {
    const rect = host.getBoundingClientRect(); return [event.clientX - rect.left, event.clientY - rect.top];
  }
  let drag: { pointerId: number; initial: Point; previous: Point; moved: boolean } | null = null;
  function down(event: PointerEvent) {
    if (event.button !== 0) return;
    if (animation) cancelAnimationFrame(animation);
    const point = local(event); drag = { pointerId: event.pointerId, initial: point, previous: point, moved: false };
    host.setPointerCapture(event.pointerId); host.style.cursor = 'grabbing';
  }
  function move(event: PointerEvent) {
    const point = local(event);
    if (drag?.pointerId === event.pointerId) {
      x += point[0] - drag.previous[0]; y += point[1] - drag.previous[1];
      drag.previous = point;
      if (Math.hypot(point[0] - drag.initial[0], point[1] - drag.initial[1]) > 4) drag.moved = true;
      render(); return;
    }
    const next = hit(point);
    if (next !== hovered) { hovered = next; callbacks.hover(next); if(scale/fitScale>=4) render(); }
  }
  function up(event: PointerEvent) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved){const point=local(event),force=[...forceMarkers].reverse().find((item)=>item.marker.visible&&Math.hypot(point[0]-(item.position[0]*scale+x+item.offset),point[1]-(item.position[1]*scale+y))<13);if(force)callbacks.selectFormation(force.id);else callbacks.select(hit(point));}
    if (host.hasPointerCapture(event.pointerId)) host.releasePointerCapture(event.pointerId);
    drag = null; host.style.cursor = 'grab';
  }
  function cancel() { drag = null; host.style.cursor = 'grab'; }
  function leave() { if (!drag) { hovered = null; callbacks.hover(null); } }
  function wheel(event: WheelEvent) { event.preventDefault(); zoomAt(Math.exp(-event.deltaY * 0.0015), local(event)); }
  host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move); host.addEventListener('pointerup', up);
  host.addEventListener('pointercancel', cancel); host.addEventListener('pointerleave', leave); host.addEventListener('wheel', wheel, { passive: false });
  const observer = new ResizeObserver(() => { if (!disposed) resizeViewport(); });
  observer.observe(host);

  function update(nextMode: MapMode, nextOwnership: Record<string, string | null>, nextSelected: string | null, nextLocale: Locale,provinceData?:Province[]) {
    if (disposed) return;
    const redrawBorders = ownership !== nextOwnership;
    const redrawLabels = labels.children.length === 0 || locale !== nextLocale || redrawBorders;
    mode = nextMode; ownership = nextOwnership; selected = nextSelected; locale = nextLocale;
    const values=new Map(provinceData?.map((province)=>[province.id,province]));
    for (const tile of tiles) {const owner=ownership[tile.province.id]??null;const country=countries.find((item)=>item.id===owner);tile.graphic.tint = mode==='political'&&country ? parseInt(country.color.slice(1),16) : provinceColor(values.get(tile.province.id)??tile.province, mode, owner);}
    if (redrawBorders) {
      boundaries.clear();
      for (const [a, b] of ownershipBorders(map.provinces, ownership)) boundaries.moveTo(a[0], a[1]).lineTo(b[0], b[1]);
      boundaries.stroke({ color: 0x383328, pixelLine:true, alpha: 0.85 });
    }
    if (redrawLabels) {
      for (const child of labels.removeChildren()) child.destroy();
      provinceLabels=[];
      for (const province of map.provinces) {
        const name=provinceMapName(province.name[locale]);if(!name)continue;
        const label = new Text({ text: name, style: { fontFamily: 'Georgia', fontSize: 12, fill: province.kind === 'land' ? '#35443d' : '#d7dece',stroke:{color:'#e6d7b5',width:1} } });
        label.anchor.set(0.5); label.position.set(...province.center); labels.addChild(label);
        provinceLabels.push({label,id:province.id,owner:ownership[province.id]??null,area:multiArea(province.geometry)});
      }
      for(const child of countryLabels.removeChildren()) child.destroy();
      realmLabels=[];
      for(const country of countries) {
        const owned=map.provinces.filter((province)=>province.kind==='land'&&ownership[province.id]===country.id);
        if(!owned.length) continue;
        const area=owned.reduce((sum,province)=>sum+multiArea(province.geometry),0);
        const largest=[...owned].sort((a,b)=>multiArea(b.geometry)-multiArea(a.geometry))[0]!;
        const label=new Text({text:country.name[locale].toLocaleUpperCase(locale),style:{fontFamily:'Georgia',fontSize:14,fill:'#33463e',stroke:{color:'#e5d9b7',width:1},letterSpacing:1.5}});
        label.anchor.set(0.5);label.position.set(...largest.center);countryLabels.addChild(label);realmLabels.push({label,area});
      }
      realmLabels.sort((a,b)=>b.area-a.area);
      for(const child of markers.removeChildren()) child.destroy();
      markerLabels=[];crossingMarkers=[];
      for(const capital of map.capitals) if(ownership[capital.provinceId]===capital.countryId) {
        const marker=new Container();marker.position.set(...capital.position);
        const icon=new Graphics().poly([0,-5,5,0,0,5,-5,0]).fill({color:0xe9d59c}).stroke({color:0x3b3222,width:1});
        const label=new Text({text:shortMapName(capital.name[locale]),style:{fontFamily:'Georgia',fontSize:11,fill:'#f4ebd5',stroke:{color:'#28323b',width:1}}});label.position.set(8,-5);
        marker.addChild(icon,label);markers.addChild(marker);
        markerLabels.push({label,marker,countryId:capital.countryId});
      }
      for(const crossing of map.crossings) {
        const from=map.provinces.find((province)=>province.id===crossing.from)!,to=map.provinces.find((province)=>province.id===crossing.to)!;
        // The short visible connector is geographic; no movement rule is implied.
        const center:Point=[(from.center[0]+to.center[0])/2,(from.center[1]+to.center[1])/2];
        const marker=new Graphics().circle(0,0,2).fill({color:0xcdb782});marker.position.set(...center);markers.addChild(marker);crossingMarkers.push(marker);
      }
    }
    highlight.clear();
    const province = map.provinces.find((item) => item.id === selected);
    if (province) {
      drawGeometry(highlight, province.geometry, 0xe8d699,0.18); highlight.alpha = 1;
      for (const polygon of province.geometry) for (const ring of polygon) highlight.poly(ring.flat());
      highlight.stroke({ color: 0xffedb0, pixelLine:true, alpha:0.95 });
    }
    render();
  }
  function updateMilitary(state:MilitaryState|null,nextNavigation:Navigation,nextSelected:string|null,nextPlayer:string|null=null){
    if(disposed)return;militaryState=state;navigation=nextNavigation;activeFormation=nextSelected;militaryPlayer=nextPlayer;
    // Snapshot objects are new every tick; keep unchanged display objects and
    // their text textures rather than rebuilding every army on the map.
    const previous=new Map(forceMarkers.map(item=>[item.id,item]));forceMarkers=[];routeLayer.clear();
    const position=(id:string):Point=>navigation[id]?.center??map.provinces.find((p)=>p.id===id)?.center??[0,0];
    if(militaryState){const offsets=new Map<string,number>();for(const formation of Object.values(militaryState.formations).sort((a,b)=>a.id.localeCompare(b.id))){
      if(formation.embarkedOn)continue;
      const point=position(formation.location),color=formation.id===activeFormation?0xf4d28d:parseInt(countries.find((c)=>c.id===formation.owner)?.color.slice(1)??'b5c3b5',16),styleKey=`${formation.kind}:${color}`;
      const total=formation.units.reduce((sum,u)=>sum+u.strength,0),text=formation.kind==='army'?total.toLocaleString(locale):`${formation.units.filter(unit=>unit.strength>0).length}`;
      let item=previous.get(formation.id);previous.delete(formation.id);
      if(!item){const marker=new Container(),label=new Text({text,style:{fontFamily:'Georgia',fontSize:11,fill:'#f3e3bb',stroke:{color:'#102433',width:2}}});label.position.set(10,-7);marker.addChild(label);forceLayer.addChild(marker);item={id:formation.id,marker,label,position:point,offset:0,styleKey:''};}
      if(item.styleKey!==styleKey){if(item.marker.children.length>1)item.marker.removeChildAt(0).destroy();const icon=new Graphics();if(formation.kind==='army')icon.rect(-8,-7,16,14).fill({color}).stroke({color:0x102433,width:1.5}).moveTo(-5,-4).lineTo(5,4).moveTo(5,-4).lineTo(-5,4).stroke({color:0x102433,width:1});else icon.poly([-9,-3,9,-3,5,6,-5,6]).fill({color}).stroke({color:0x102433,width:1.5}).moveTo(0,-3).lineTo(0,-11).lineTo(6,-4).stroke({color,width:1.5});item.marker.addChildAt(icon,0);item.styleKey=styleKey;}
      if(item.label.text!==text)item.label.text=text;item.position=point;item.offset=offsets.get(formation.location)??0;offsets.set(formation.location,item.offset+Math.max(45,item.label.width+30));forceMarkers.push(item);
      if(formation.id===activeFormation&&formation.route.length){routeLayer.moveTo(...point);for(const id of formation.route)routeLayer.lineTo(...position(id));routeLayer.stroke({color:0xf5d796,pixelLine:true,alpha:.8});}
    }}
    for(const item of previous.values())item.marker.destroy({children:true});
    const remainingForts=new Set(fortsById.keys());fortMarkers=[];
    if(militaryState)for(const [id,fort] of Object.entries(militaryState.forts))if(fort.level){
      remainingForts.delete(id);const occupied=fort.garrison>0;let item=fortsById.get(id);
      if(item&&item.occupied!==occupied){item.marker.destroy({children:true});fortsById.delete(id);item=undefined;}
      if(!item){const marker=new Container(),icon=new Graphics().poly([-7,6,-7,-5,-4,-5,-4,-2,-1,-2,-1,-5,2,-5,2,-2,5,-2,5,-5,8,-5,8,6]).fill({color:occupied?0xd6b67b:0x807764}).stroke({color:0x253846,width:1});marker.addChild(icon);fortLayer.addChild(marker);item={marker,occupied};fortsById.set(id,item);}
      item.marker.position.set(...position(id));fortMarkers.push(item.marker);
    }
    for(const id of remainingForts){fortsById.get(id)!.marker.destroy({children:true});fortsById.delete(id);}
    render();
  }

  reset();
  return {
    updateTradeRoute:(points)=>{tradeRouteLayer.clear();if(points.length){tradeRouteLayer.moveTo(...points[0]!);for(const point of points.slice(1))tradeRouteLayer.lineTo(...point);tradeRouteLayer.stroke({color:0xf5d796,pixelLine:true,alpha:.95});}render();},
    setReducedMotion:(value)=>{reducedMotion=value;if(value&&animation){cancelAnimationFrame(animation);animation=0;}},
    setExclusions:(rectangles)=>{uiExclusions=rectangles;render();},
    updateMilitary,
    focusCountry:(ids)=>{resizeViewport();const owned=tiles.filter(tile=>ids.includes(tile.province.id));if(!owned.length)return;
      if(animation)cancelAnimationFrame(animation);animation=0;
      const left=Math.min(...owned.map(tile=>tile.bounds[0])),top=Math.min(...owned.map(tile=>tile.bounds[1])),right=Math.max(...owned.map(tile=>tile.bounds[2])),bottom=Math.max(...owned.map(tile=>tile.bounds[3]));
      scale=Math.max(fitScale*1.5,Math.min(fitScale*4,viewportWidth/Math.max(1,right-left)*.7,viewportHeight/Math.max(1,bottom-top)*.7));
      x=viewportWidth/2-(left+right)/2*scale;y=viewportHeight/2-(top+bottom)/2*scale;render();
    },
    focus:(point)=>{resizeViewport();if(animation)cancelAnimationFrame(animation);animation=0;scale=fitScale*4;x=viewportWidth/2-point[0]*scale;y=viewportHeight/2-point[1]*scale;render();},
    update, zoom: (factor) => zoomAt(factor, [host.clientWidth / 2, host.clientHeight / 2]), reset,
    dispose() {
      if (disposed) return; disposed = true;
      if (animation) cancelAnimationFrame(animation);
      if(pendingRender)cancelAnimationFrame(pendingRender);
      observer.disconnect();
      host.removeEventListener('pointerdown', down); host.removeEventListener('pointermove', move); host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', cancel); host.removeEventListener('pointerleave', leave); host.removeEventListener('wheel', wheel);
      app.destroy(true, { children: true });
    },
  };
}
