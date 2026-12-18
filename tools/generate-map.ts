import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { Delaunay } from 'd3-delaunay';
import clipping from 'polygon-clipping';
import { mapSettingsSchema, mapSchema, type Province,type AtlasMap } from '../src/data/mapSchema';
import { loadGameConfig } from '../src/data/load';
import { SeededRandom } from '../src/sim/random';
import { reconstructionSchema, type ReconstructionRegion } from '../src/data/reconstructionSchema';
import { createSpatialIndex } from '../src/sim/spatialIndex';
import { geographyModelSchema,geographicLinksSchema } from '../src/data/geographySchema';
import { project, unproject, contains as rawContains, centroid, polygonArea, multiArea, geometryBounds, simplifyLine, type Point, type MultiPolygon, type Ring } from '../src/sim/geometry';
// Ersatt av fas 2:s kartgenerator (tools/map2). Kör inte: den skulle skriva över den nya kartan och rikeslistan.
if (!process.env.SAECULA_OLD_MAP) throw new Error('Ersatt av tools/map2 (fas 2). Sätt SAECULA_OLD_MAP=1 bara för att återskapa den gamla kartan.');

interface Feature { properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } }
const root = fileURLToPath(new URL('../', import.meta.url));
const sourceDir = join(root, 'tools/sources/natural-earth');
const settings = mapSettingsSchema.parse(JSON.parse(readFileSync(join(root, 'data/map-settings.json'), 'utf8')));
const random = new SeededRandom(loadGameConfig().seed);
const environment=geographyModelSchema.parse(JSON.parse(readFileSync(join(root,'data/geography-model.json'),'utf8')));
const links=geographicLinksSchema.parse(JSON.parse(readFileSync(join(root,'data/geographic-links.json'),'utf8')));
const [west, south, east, north] = settings.bounds;
const geoBox: MultiPolygon = [[[[west, south], [east, south], [east, north], [west, north], [west, south]]]];
function readFeatures(name: string): Feature[] {
  const data = JSON.parse(readFileSync(join(sourceDir, `${name}.geojson`), 'utf8')) as { type: string; features: Feature[] };
  if (data.type !== 'FeatureCollection') throw new Error('Invalid source');
  return data.features;
}
function polygons(feature: Feature): MultiPolygon {
  if (feature.geometry.type === 'Polygon') return [feature.geometry.coordinates as MultiPolygon[number]];
  if (feature.geometry.type === 'MultiPolygon') return feature.geometry.coordinates as MultiPolygon;
  return [];
}
function round(point: Point): Point { return [Math.round(point[0] * 1000) / 1000, Math.round(point[1] * 1000) / 1000]; }
function projected(geometry: MultiPolygon): MultiPolygon {
  return geometry.map((polygon) => polygon.map((ring) => simplifyLine(ring.map((point) => round(project(point, settings.projection.center))), 1.5)));
}
const maskIndex = new WeakMap<MultiPolygon, { geometry: MultiPolygon; bounds: [number, number, number, number] }[]>();
function contains(point: Point, geometry: MultiPolygon): boolean {
  let index = maskIndex.get(geometry);
  if (!index) { index = geometry.map((polygon) => ({ geometry: [polygon], bounds: geometryBounds([polygon]) })); maskIndex.set(geometry, index); }
  return index.some((item) => point[0] >= item.bounds[0] && point[0] <= item.bounds[2] && point[1] >= item.bounds[1] && point[1] <= item.bounds[3] && rawContains(point, item.geometry));
}
function clean(geometry: MultiPolygon): MultiPolygon {
  // Preserve clipping intersections: independently rounding cuts creates overlaps.
  return geometry.filter((polygon) => polygonArea(polygon) > 0.001);
}
const landSource = readFeatures('ne_10m_land').flatMap(polygons);
const clippedLand = clipping.intersection(landSource, geoBox) as MultiPolygon;
const physicalLand = clean(projected(clippedLand));
const lakeSource = readFeatures('ne_10m_lakes').filter((feature) => String(feature.properties.featurecla ?? feature.properties.FEATURECLA).toLowerCase() === 'lake').flatMap(polygons);
const lakes = clean(projected(clipping.intersection(lakeSource, geoBox) as MultiPolygon));
const landMask = lakes.length ? clean(clipping.difference(physicalLand, lakes) as MultiPolygon) : physicalLand;
const outline: Ring = [];
for (let longitude = west; longitude < east; longitude++) outline.push(project([longitude, south], settings.projection.center));
for (let latitude = south; latitude < north; latitude++) outline.push(project([east, latitude], settings.projection.center));
for (let longitude = east; longitude > west; longitude--) outline.push(project([longitude, north], settings.projection.center));
for (let latitude = north; latitude > south; latitude--) outline.push(project([west, latitude], settings.projection.center));
outline.push(outline[0]!);
const domain: MultiPolygon = [[outline.map(round)]];
const seaMask = clean(clipping.difference(domain, physicalLand) as MultiPolygon);
const bounds = geometryBounds(domain);

function seeds(mask: MultiPolygon, count: number): Point[] {
  const points: Point[] = [];
  const localBounds = geometryBounds(mask);
  let attempts = 0;
  while (points.length < count && attempts++ < count * 20000) {
    const point: Point = [localBounds[0] + random.next() * (localBounds[2] - localBounds[0]), localBounds[1] + random.next() * (localBounds[3] - localBounds[1])];
    if (contains(point, mask)) points.push(point);
  }
  if (points.length !== count) throw new Error('Seed rejection limit reached');
  return points;
}

function cells(mask: MultiPolygon, points: Point[]): MultiPolygon[] {
  if(points.length===1) return [mask];
  const voronoi = Delaunay.from(points).voronoi(bounds);
  const masks = mask.map((polygon) => ({ polygon, bounds: geometryBounds([polygon]) }));
  return points.map((_, index) => {
    const ring = voronoi.cellPolygon(index);
    if (!ring) return [];
    const cell: MultiPolygon = [[Array.from(ring, (point) => [point[0], point[1]] as Point)]];
    const box = geometryBounds(cell);
    const nearby = masks.filter((item) => item.bounds[0] <= box[2] && item.bounds[2] >= box[0] && item.bounds[1] <= box[3] && item.bounds[3] >= box[1]).map((item) => item.polygon);
    return nearby.length ? clean(clipping.intersection(cell, nearby) as MultiPolygon) : [];
  });
}

function generate(mask: MultiPolygon, count: number, kind: 'land' | 'sea', offset = 0, region?: ReconstructionRegion): Province[] {
  let points = seeds(mask, count);
  for (let iteration = 0; iteration < settings.lloydIterations; iteration++) {
    const current = cells(mask, points);
    points = current.map((geometry, index) => {
      const largest = [...geometry].sort((a, b) => polygonArea(b) - polygonArea(a))[0];
      const candidate = largest?.[0] ? centroid(largest[0]) : points[index]!;
      return contains(candidate, geometry) ? candidate : points[index]!;
    });
  }
  return cells(mask, points).map((geometry, index) => ({
    id: `${kind === 'land' ? 'p' : 's'}${String(index + offset + 1).padStart(4, '0')}`,
    name: region ? {sv: count === 1 ? region.name.sv : `${region.name.sv} · ${index + 1}`,en:count === 1 ? region.name.en : `${region.name.en} · ${index + 1}`} : { sv: `${kind === 'land' ? 'Olöst kartområde' : 'Havszon'} ${index + 1}`, en: `${kind === 'land' ? 'Unresolved map area' : 'Sea zone'} ${index + 1}` },
    kind, owner: region?.owner ?? null, controller: region?.owner ?? null, geometry, center: round(points[index]!),
    location: round(unproject(points[index]!, settings.projection.center)), neighbors: [],
    terrain: kind === 'sea' ? 'sea' : 'unknown', climate: kind === 'sea' ? 'sea' : 'unknown',
    coast: false, port: false, development: null, culture: null, religion: null, tradeGood: null,
    fortification: null, buildings: [], unrest: null, autonomy: null, supplyCapacity: null, population: null,
    source: region ? `reconstruction:${region.id}` : kind === 'land' ? 'historical-owner-unresolved' : 'generated-sea-zone', confidence: 'låg',
    geometrySource: region ? 'own-estimated-regions-natural-earth-voronoi' : 'natural-earth-generated-voronoi', geometryConfidence: region ? 'låg' : 'medel',
    regionId:region?.id ?? null, ownershipStatus:kind === 'sea' ? 'none' : region?.status ?? 'unresolved',
    terrainSource:'not-classified',climateSource:'not-classified',environmentConfidence:'låg',portStatus:kind==='sea'?'none':'unresolved',
  }));
}

console.log('Genererar landprovinser...');
const reconstruction = reconstructionSchema.parse(JSON.parse(readFileSync(join(root,'data/reconstruction.json'),'utf8')));
const reviewedRegions=[...reconstruction.regions];
// Equal-priority competing sketches confer no right to pick an owner by file order.
for(let a=0;a<reconstruction.regions.length;a++) for(let b=a+1;b<reconstruction.regions.length;b++) {
  const first=reconstruction.regions[a]!,second=reconstruction.regions[b]!;
  if(!first.owner||!second.owner||first.owner===second.owner||first.priority!==second.priority) continue;
  const left=geometryBounds([[first.polygon]]),right=geometryBounds([[second.polygon]]);
  if(left[0]>right[2]||left[2]<right[0]||left[1]>right[3]||left[3]<right[1]) continue;
  const overlap=clipping.intersection([[first.polygon]],[[second.polygon]]) as MultiPolygon;
  for(let part=0;part<overlap.length;part++) {
    const polygon=overlap[part]!;
    if(multiArea(projected([polygon]))<1) continue;
    reviewedRegions.push({id:`sketch-overlap:${first.id}:${second.id}:${part}`,owner:null,name:{sv:'Olöst överlapp mellan gränsskisser',en:'Unresolved boundary sketch overlap'},polygon:polygon[0]!,priority:first.priority+1,anchor:centroid(polygon[0]!),source:[...new Set([...first.source,...second.source])],basis:`Equal-priority sketches for ${first.owner} and ${second.owner} overlap. No evidence establishes boundary precedence; ownership remains unresolved.`,limitations:['This is an overlap between low-confidence original sketches, not evidence of a specific historical conflict.'],confidence:'låg',status:'unresolved'});
  }
}
const partitions: {region?:ReconstructionRegion; mask:MultiPolygon; count:number; weight:number}[] = [];
let unallocated = landMask;
// Priority is explicit in each reviewed original outline; holes remain unowned.
for(const region of [...reviewedRegions].sort((a,b)=>b.priority-a.priority || a.id.localeCompare(b.id,'en'))) {
  const geographic=clipping.intersection([[region.polygon]],geoBox) as MultiPolygon;
  if(!geographic.length) continue;
  const mask=clean(clipping.intersection(projected(geographic),unallocated) as MultiPolygon);
  if(multiArea(mask)<0.05) { console.log(`Tomt/övertäckt område: ${region.id}`); continue; }
  partitions.push({region,mask,count:1,weight:Math.sqrt(multiArea(mask))});
  unallocated=clean(clipping.difference(unallocated,mask) as MultiPolygon);
}
const unresolvedRemainder:ReconstructionRegion={id:'unresolved-source-gaps',owner:null,name:{sv:'Olöst källområde',en:'Unresolved source area'},polygon:geoBox[0]![0]!,priority:-1,anchor:settings.projection.center,source:['physical-natural-earth'],basis:'No dated territorial attribution supports this remainder. Physical geography alone does not establish ownership.',limitations:['No capital-distance or modern-border fallback is used. Unassigned does not mean historically uninhabited or stateless.'],confidence:'låg',status:'unresolved'};
if(unallocated.length) partitions.push({region:unresolvedRemainder,mask:unallocated,count:1,weight:Math.sqrt(multiArea(unallocated))});
// Major disconnected land pieces get separate cells (e.g. opposite strait shores).
// Minor islets remain grouped with the nearest piece of the same documented region.
const componentPartitions:typeof partitions=[];
for(const item of partitions) {
  const sorted=[...item.mask].sort((a,b)=>polygonArea(b)-polygonArea(a));
  const major=sorted.filter((polygon,index)=>index===0||polygonArea(polygon)>=200);
  const groups=major.map((polygon)=>({region:item.region,mask:[polygon] as MultiPolygon,count:1,weight:0}));
  for(const polygon of sorted.filter((shape)=>!major.includes(shape))) {
    const point=centroid(polygon[0]!);
    const closest=[...groups].sort((a,b)=>{const ac=centroid(a.mask[0]![0]!),bc=centroid(b.mask[0]![0]!);return Math.hypot(ac[0]-point[0],ac[1]-point[1])-Math.hypot(bc[0]-point[0],bc[1]-point[1]);})[0]!;
    closest.mask.push(polygon);
  }
  for(const group of groups) {group.weight=Math.sqrt(multiArea(group.mask));componentPartitions.push(group);}
}
partitions.splice(0,partitions.length,...componentPartitions);
if(partitions.length>settings.landProvinceTarget) throw new Error('More historical regions than province budget');
// Largest-remainder allocation gives every surviving bounded polity a cell.
const budget=settings.landProvinceTarget-partitions.length;
const weightSum=partitions.reduce((sum,item)=>sum+item.weight,0);
const fractional=partitions.map((item,index)=>{const share=budget*item.weight/weightSum;item.count+=Math.floor(share);return {index,remainder:share-Math.floor(share)};});
let extra=settings.landProvinceTarget-partitions.reduce((sum,item)=>sum+item.count,0);
for(const entry of fractional.sort((a,b)=>b.remainder-a.remainder||a.index-b.index)) if(extra-->0) partitions[entry.index]!.count++;
const landProvinces:Province[]=[];
for(const item of partitions) landProvinces.push(...generate(item.mask,item.count,'land',landProvinces.length,item.region));
const provinces = [...landProvinces,...generate(seaMask, settings.seaZoneTarget, 'sea')];
const regionCounts=new Map<string,number>();
for(const province of landProvinces) if(province.regionId) regionCounts.set(province.regionId,(regionCounts.get(province.regionId)??0)+1);
const ordinals=new Map<string,number>();
for(const province of landProvinces) if(province.regionId) {
  const region=partitions.find((item)=>item.region?.id===province.regionId)!.region!;
  const ordinal=(ordinals.get(region.id)??0)+1;ordinals.set(region.id,ordinal);
  province.name={sv:regionCounts.get(region.id)===1?region.name.sv:`${region.name.sv} · ${ordinal}`,en:regionCounts.get(region.id)===1?region.name.en:`${region.name.en} · ${ordinal}`};
}
const edges = new Map<string, Set<string>>();
for (const province of provinces) for (const polygon of province.geometry) for (const ring of polygon) {
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i]!, b = ring[i + 1]!;
    const first = `${a[0].toFixed(2)},${a[1].toFixed(2)}`;
    const second = `${b[0].toFixed(2)},${b[1].toFixed(2)}`;
    if (first === second) continue;
    const key = first < second ? `${first}:${second}` : `${second}:${first}`;
    const ids = edges.get(key) ?? new Set<string>(); ids.add(province.id); edges.set(key, ids);
  }
}
const byId = new Map(provinces.map((province) => [province.id, province]));
for (const ids of edges.values()) if (ids.size > 1) {
  for (const id of ids) for (const neighbor of ids) if (id !== neighbor) {
    const province = byId.get(id)!;
    if (!province.neighbors.includes(neighbor)) province.neighbors.push(neighbor);
  }
}
// Land and sea tessellations have different edges. Find actual coast contact.
const seaProvinces = provinces.filter((province) => province.kind === 'sea');
const spatial=createSpatialIndex(provinces);
for (const province of provinces.filter((province) => province.kind === 'land')) {
  for (const polygon of province.geometry) {
    const ring = polygon[0]!;
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[i]!, b = ring[i + 1]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 0.01) continue;
      const midpoint: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const candidates: Point[] = [
        [midpoint[0] + (b[1] - a[1]) / length * 0.03, midpoint[1] - (b[0] - a[0]) / length * 0.03],
        [midpoint[0] - (b[1] - a[1]) / length * 0.03, midpoint[1] + (b[0] - a[0]) / length * 0.03],
      ];
      for(const point of candidates) {
        const other=spatial.at(point,province);
        if(other && !province.neighbors.includes(other.id)) {province.neighbors.push(other.id);if(!other.neighbors.includes(province.id)) other.neighbors.push(province.id);}
      }
      const water = candidates.find((point) => contains(point, seaMask));
      if (!water) continue;
      province.coast = true;
      const sea = spatial.at(water);
      if (sea) {
        if (!province.neighbors.includes(sea.id)) province.neighbors.push(sea.id);
        if (!sea.neighbors.includes(province.id)) sea.neighbors.push(province.id);
      }
    }
  }
}

const rivers: Point[][] = [];
for (const feature of readFeatures('ne_10m_rivers_lake_centerlines')) {
  const lines = feature.geometry.type === 'LineString' ? [feature.geometry.coordinates as Point[]] : feature.geometry.type === 'MultiLineString' ? feature.geometry.coordinates as Point[][] : [];
  for (const line of lines) {
    let segment: Point[] = [];
    for (const point of line) {
      if (point[0] >= west && point[0] <= east && point[1] >= south && point[1] <= north) segment.push(round(project(point, settings.projection.center)));
      else { if (segment.length > 1) rivers.push(simplifyLine(segment, 1)); segment = []; }
    }
    if (segment.length > 1) rivers.push(simplifyLine(segment, 1));
  }
}
const physicalFeatures=readFeatures('ne_10m_geography_regions_polys');
const mountains = physicalFeatures.filter((feature) => String(feature.properties.FEATURECLA ?? feature.properties.featurecla).includes('Range')).flatMap((feature) => {
  const geometry = clipping.intersection(polygons(feature), geoBox) as MultiPolygon;
  return geometry.length ? [{ name: String(feature.properties.NAME), geometry: projected(geometry) }] : [];
});
const deserts=physicalFeatures.filter((feature)=>feature.properties.FEATURECLA==='Desert').flatMap((feature)=>{const shape=clipping.intersection(polygons(feature),geoBox) as MultiPolygon;return shape.length?[{geometry:projected(shape)}]:[];});
const mountainIndex=createSpatialIndex(mountains),desertIndex=createSpatialIndex(deserts);
function within(point:Point,box:readonly number[]) {return point[0]>=box[0]!&&point[1]>=box[1]!&&point[0]<=box[2]!&&point[1]<=box[3]!;}
for(const province of provinces) {
  if(province.kind==='sea') {province.terrainSource='natural-earth-physical';province.climateSource='not-applicable-sea';continue;}
  const mountain=mountainIndex.at(province.center),desert=desertIndex.at(province.center);
  province.terrain=mountain?'mountains':desert?'desert':within(province.location,environment.rules.forestBounds)?'forest':'plains';
  province.terrainSource=mountain||desert?'natural-earth-physical-center-classification':environment.source;
  province.climate=province.location[1]>=environment.rules.coldLatitude||(mountain&&province.location[1]>=environment.rules.mountainColdLatitude)?'cold':desert||within(province.location,environment.rules.dryBounds)?'arid':'temperate';
  province.climateSource=environment.source;
}
const capitals:AtlasMap['capitals']=[];
for(const region of reconstruction.regions) if(region.owner && region.capital && !capitals.some((capital)=>capital.countryId===region.owner)) {
  let position=project(region.capital.location,settings.projection.center);
  let province=spatial.at(position);
  // Small coastal/island centres may disappear at the physical source's scale.
  // Snap only from water/mask gaps, never from another or unresolved land owner.
  if(!province||province.kind==='sea') {
    const original=position;let best=5;
    for(const candidate of landProvinces.filter((item)=>item.owner===region.owner)) for(const polygon of candidate.geometry) {
      const interior=centroid(polygon[0]!);
      for(const vertex of polygon[0]!) if(Math.hypot(vertex[0]-original[0],vertex[1]-original[1])<best) {
        for(const step of [0.0001,0.001,0.01]) {
          const moved:Point=[vertex[0]+(interior[0]-vertex[0])*step,vertex[1]+(interior[1]-vertex[1])*step];
          const distance=Math.hypot(moved[0]-original[0],moved[1]-original[1]);
          if(distance<best&&contains(moved,candidate.geometry)) {position=moved;province=candidate;best=distance;break;}
        }
      }
    }
  }
    if(province?.owner===region.owner && province.kind==='land') capitals.push({countryId:region.owner,provinceId:province.id,name:region.capital.name,location:region.capital.location,position:round(position),source:region.capital.source,confidence:'låg'});
}
function nearbyLand(location:Point,maxDistance=12,coastal=false) {
  const point=project(location,settings.projection.center);
  const direct=spatial.at(point);
  if(direct?.kind==='land'&&(!coastal||direct.coast)) return direct;
  let nearest:Province|undefined;let minimum=maxDistance;
  for(const province of landProvinces) if(!coastal||province.coast) for(const polygon of province.geometry) for(const vertex of polygon[0]??[]) {
    const distance=Math.hypot(vertex[0]-point[0],vertex[1]-point[1]);if(distance<minimum){nearest=province;minimum=distance;}
  }
  return nearest;
}
const crossings:AtlasMap['crossings']=[];
for(const link of links.straits) {
  const from=nearbyLand(link.from),to=nearbyLand(link.to);
  if(!from||!to||from.id===to.id) {console.log(`Sund utan två separata landceller: ${link.name.sv}`);continue;}
  crossings.push({from:from.id,to:to.id,type:'strait',source:links.source,name:link.name,confidence:'låg'});
  if(!from.neighbors.includes(to.id)) from.neighbors.push(to.id);if(!to.neighbors.includes(from.id)) to.neighbors.push(from.id);
}
for(const port of links.ports) {const province=nearbyLand(port.location,25,true);if(province?.owner){province.port=true;province.portStatus='estimated';}}
for(const province of provinces) province.neighbors.sort();

const regions=[...reviewedRegions,unresolvedRemainder].map(({id,name,owner,source,basis,limitations,status,confidence})=>({id,name,owner,source,basis,limitations,status,confidence}));
const result = mapSchema.parse({ version: 1, seed: loadGameConfig().seed, settings, bounds, landMask, seaMask, lakes, rivers, mountains, provinces, crossings,regions,capitals });
const destination = join(root, 'data/map.json');
if (existsSync(destination)) {
  const backup = join(root, '.source-backups'); mkdirSync(backup, { recursive: true });
  copyFileSync(destination, join(backup, `map-${Date.now()}.json`));
}
writeFileSync(destination, JSON.stringify(result) + '\n');
console.log(`${landProvinces.length} landprovinser, ${seaProvinces.length} havszoner; ${landProvinces.filter((province)=>province.owner).length} med dokumenterad uppskattningsägare, ${crossings.length} sund och ${capitals.length} huvudstads-/residensmarkörer.`);
