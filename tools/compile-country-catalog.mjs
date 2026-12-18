import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
// Ersatt av fas 2:s kartgenerator (tools/map2). Kör inte: den skulle skriva över den nya kartan och rikeslistan.
if (!process.env.SAECULA_OLD_MAP) throw new Error('Ersatt av tools/map2 (fas 2). Sätt SAECULA_OLD_MAP=1 bara för att återskapa den gamla kartan.');

const root = fileURLToPath(new URL('../', import.meta.url));
const sources = [];
const countries = [];
const unions = [];
const reconstruction={regions:[],countries:[],sources:[]};
const confidence = { high: 'hög', medium: 'medel', low: 'låg' };
const palette = ['#809eab','#986e72','#b79861','#808d62','#9b819d','#617e8c','#b6856c','#9eaa8c'];
function hash(text) { let value = 0; for (const char of text) value = Math.imul(value ^ char.charCodeAt(0),16777619); return value >>> 0; }
for (const region of ['west','central','east']) {
  const input = JSON.parse(readFileSync(join(root,`tools/sources/historical-${region}.json`),'utf8'));
  for (const source of input.sources) sources.push({ id:`${region}:${source.id}`, title:source.title, url:source.url, publisher:source.publisher ?? source.title.split(':')[0], reuse:'facts-only-reference' });
  for (const country of input.countries) {
    if (country.geometry !== null) throw new Error('Catalog is not a geometry approval');
    const source = (Array.isArray(country.source) ? country.source : [country.source]).map((id) => `${region}:${id}`);
    const value = hash(country.id);
    countries.push({
      id:country.id, name:country.name ?? {sv:country.nameSv,en:country.nameEn},
      color:palette[value % palette.length],
      flag:{ pattern:['bands','cross','quartered'][value % 3], colors:[palette[value % palette.length],'#e7ddbc',palette[(value + 3) % palette.length]] },
      source, confidence:confidence[country.confidence], confidenceScope:'identity-only',
      geometryConfidence:'unresolved', ownerAssignmentAllowed:false,
      union:(input.unions ?? []).find((union) => union.members.includes(country.id))?.id ?? null,
    });
  }
  for (const union of input.unions ?? []) unions.push({ id:union.id,name:union.name,members:union.members,source:(union.sources ?? [union.source]).map((id) => `${region}:${id}`),confidence:confidence[union.confidence],asOf:'1444-01-01' });
}
for(const area of ['west','central','east']) {
  const path=join(root,`tools/sources/reconstruction-${area}.json`);
  if(!existsSync(path)) throw new Error(`Missing reconstruction review: ${area}`);
  const input=JSON.parse(readFileSync(path,'utf8'));
  const prefix=`reconstruction-${area}:`;
  for(const source of input.sources) {const normalized={...source,id:prefix+source.id};reconstruction.sources.push(normalized);sources.push(normalized);}
  for(const region of input.regions) reconstruction.regions.push({...region,id:prefix+region.id,source:region.source.map((id)=>prefix+id),...(region.capital?{capital:{...region.capital,source:region.capital.source.map((id)=>prefix+id)}}:{})});
  for(const country of input.countries) {
    const source=country.source.map((id)=>prefix+id);
    reconstruction.countries.push({...country,source});
    const existing=countries.find((item)=>item.id===country.id);
    if(existing) {existing.source=[...new Set([...existing.source,...source])];continue;}
    const value=hash(country.id);
    countries.push({id:country.id,name:country.name,color:palette[value%palette.length],flag:{pattern:['bands','cross','quartered'][value%3],colors:[palette[value%palette.length],'#e7ddbc',palette[(value+3)%palette.length]]},source,confidence:country.confidence,confidenceScope:'identity-only',geometryConfidence:'unresolved',ownerAssignmentAllowed:false,union:null});
  }
}
for(const country of countries) if(reconstruction.regions.some((region)=>region.owner===country.id && region.status==='estimated')) {country.geometryConfidence='låg';country.ownerAssignmentAllowed=true;}
const environment=JSON.parse(readFileSync(join(root,'data/geography-model.json'),'utf8'));
sources.push(...environment.references);
const ids = new Set(countries.map((country) => country.id));
if (ids.size !== countries.length) throw new Error('Duplicate polity IDs');
const sourceIds = new Set(sources.map((source) => source.id));
for (const country of countries) for (const source of country.source) if (!sourceIds.has(source)) throw new Error(`Unknown source ${source}`);
for(const region of reconstruction.regions) {
  if(region.owner && !ids.has(region.owner)) throw new Error(`Unknown reconstructed owner ${region.owner}`);
  for(const id of [...region.source,...(region.capital?.source??[])]) if(!sourceIds.has(id)) throw new Error(`Unknown region source ${id}`);
}
function save(name,data) {
  const path=join(root,'data',name);
  if(existsSync(path)) { const backup=join(root,'.source-backups');mkdirSync(backup,{recursive:true});copyFileSync(path,join(backup,`${Date.now()}-${name}`)); }
  writeFileSync(path,JSON.stringify(data,null,2)+'\n');
}
save('countries.json',countries);
save('unions.json',unions);
save('historical-sources.json',sources);
save('reconstruction.json',reconstruction);
console.log(`${countries.length} identitetsposter, ${reconstruction.regions.length} dokumenterade uppskattnings-/olösta regioner, ${sources.length} referenser och ${unions.length} union.`);
