import {validEventCatalog} from '../src/data/eventCatalog';
import {feedbackConfig} from '../src/ui/feedbackReport';
import {validInteriorCatalog} from '../src/data/interiorCatalog';
import sv from '../data/locales/sv.json';
import { loadGameConfig } from '../src/data/load';
import { validateTranslations } from '../src/ui/i18n';
import { readFileSync } from 'node:fs';
import { mapSchema } from '../src/data/mapSchema';
import { loadCountryCatalog } from '../src/data/catalog';
import { reconstructionSchema } from '../src/data/reconstructionSchema';
import { geographyModelSchema,geographicLinksSchema } from '../src/data/geographySchema';
import {validateScenarioData} from '../src/data/scenario';

try {
  loadGameConfig();
  validateTranslations();
  if(!feedbackConfig.recipient)throw new Error('Missing feedback recipient');
  const catalog = loadCountryCatalog();
  const scenario=validateScenarioData();
  if(!validEventCatalog({...scenario,countries:catalog.countries,fingerprint:'validation'}))throw new Error('Invalid event references or safe options');
  const rulerIds=new Set(scenario.rulers.rulers.map((ruler)=>ruler.id)),rulerSources=new Set(scenario.rulers.sources.map((source)=>source.id));
  if(rulerIds.size!==scenario.rulers.rulers.length||rulerSources.size!==scenario.rulers.sources.length||new Set(scenario.rulers.governments.map((item)=>item.countryId)).size!==scenario.rulers.governments.length)throw new Error('Duplicate ruler catalog IDs');
  for(const ruler of [...scenario.rulers.rulers,...scenario.rulers.governments])for(const source of ruler.source)if(!rulerSources.has(source))throw new Error('Unknown person source');
  for(const government of scenario.rulers.governments){if(!catalog.countries.some((country)=>country.id===government.countryId))throw new Error('Unknown government country');if(government.rulerId&&!rulerIds.has(government.rulerId)||government.regentId&&!rulerIds.has(government.regentId)||government.heirId&&!rulerIds.has(government.heirId))throw new Error('Unknown government person');}
  const read=(name:string)=>JSON.parse(readFileSync(new URL(`../data/${name}.json`,import.meta.url),'utf8'));
  reconstructionSchema.parse(read('reconstruction'));
  geographyModelSchema.parse(read('geography-model'));geographicLinksSchema.parse(read('geographic-links'));
  const map = mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url), 'utf8')));
  if(!validInteriorCatalog({...scenario,countries:catalog.countries,fingerprint:'validation'},map))throw new Error('Invalid interior catalog references or progression');
  const textKeys=new Set(Object.keys(sv));for(const event of scenario.events.events)for(const key of [event.titleKey,event.bodyKey,...event.options.map((o)=>o.titleKey)])if(!textKeys.has(key))throw new Error('Unknown event translation');for(const key of [...scenario.knowledge.tracks.flatMap((t)=>t.levels.map((l)=>l.nameKey)),...scenario.knowledge.traditions.flatMap((g)=>[g.nameKey,...g.steps.map((s)=>s.nameKey)])])if(!textKeys.has(key))throw new Error('Unknown knowledge translation');
  const byId = new Map(map.provinces.map((province) => [province.id, province]));
  if (byId.size !== map.provinces.length) throw new Error('Duplicate province IDs');
  const countries=new Set(catalog.countries.map((country)=>country.id)),sources=new Set(catalog.sources.map((source)=>source.id));
  const regions=new Map(map.regions.map((region)=>[region.id,region]));
  if(regions.size!==map.regions.length) throw new Error('Duplicate reconstruction region IDs');
  for(const region of regions.values()) for(const source of region.source) if(!sources.has(source)) throw new Error(`Unknown region source: ${source}`);
  for(const province of map.provinces) {
    if(province.owner && !countries.has(province.owner)) throw new Error(`Unknown province owner: ${province.id}`);
    if(province.regionId && !regions.has(province.regionId)) throw new Error(`Unknown province region: ${province.id}`);
    // Kartan 1444 (fas 2) har ägare med redovisad säkerhet hög/medel/låg; alla ägare är bedömningar och märks som sådana.
    if(province.owner && province.ownershipStatus!=='estimated') throw new Error(`Unmarked estimated ownership: ${province.id}`);
  }
  // Riksmål: kända riken, provinser och texter.
  const provinceIds=new Set(map.provinces.map((province)=>province.id)),goalCatalog=validateScenarioData().goals,goalIds=new Set<string>();
  for(const [owner,goals] of [['generic',goalCatalog.generic],...Object.entries(goalCatalog.countries)] as const){
    if(owner!=='generic'&&!countries.has(owner))throw new Error(`Unknown goal realm: ${owner}`);
    for(const goal of goals){
      if(goalIds.has(goal.id))throw new Error(`Duplicate goal: ${goal.id}`);goalIds.add(goal.id);
      if(!textKeys.has(goal.titleKey)||!textKeys.has(goal.bodyKey))throw new Error(`Missing goal text: ${goal.id}`);
      const c=goal.condition,ids=c.kind==='own'?c.provinces:c.kind==='develop'?[c.province]:[];
      for(const id of ids)if(!provinceIds.has(id))throw new Error(`Unknown goal province: ${goal.id}/${id}`);
      if(c.kind==='alliance')for(const id of c.with)if(!countries.has(id))throw new Error(`Unknown goal ally: ${goal.id}/${id}`);
    }
  }
  for(const crossing of map.crossings) if(byId.get(crossing.from)?.kind!=='land'||byId.get(crossing.to)?.kind!=='land'||!byId.get(crossing.from)?.neighbors.includes(crossing.to)) throw new Error('Invalid strait graph');
  for(const capital of map.capitals) if(byId.get(capital.provinceId)?.owner!==capital.countryId) throw new Error(`Capital outside owner: ${capital.countryId}`);
  for (const province of map.provinces) for (const neighbor of province.neighbors) {
    if (neighbor === province.id || !byId.get(neighbor)?.neighbors.includes(province.id)) throw new Error(`Invalid adjacency: ${province.id}/${neighbor}`);
  }
  console.log(`Konfiguration, språk, ${catalog.countries.length} landposter och ${map.provinces.length} kartområden: giltiga. Historiska ägare är en separat färdigställandekontroll.`);
} catch (error) {
  console.error('Ogiltig data:', error instanceof Error ? error.message : 'Okänt fel');
  process.exitCode = 1;
}
