import { readFileSync } from 'node:fs';
import { mapSchema } from '../src/data/mapSchema';
import { loadCountryCatalog } from '../src/data/catalog';

const map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8')));
const catalog=loadCountryCatalog();
const land=map.provinces.filter((province)=>province.kind==='land');
const unresolved=land.filter((province)=>province.owner===null);
const unknownTerrain=land.filter((province)=>province.terrain==='unknown');
const unknownClimate=land.filter((province)=>province.climate==='unknown');
const required=['sweden','denmark','norway','england','france','castile','aragon','portugal','austria','poland','lithuania','muscovy','novgorod','ottomans','venice','genoa','brandenburg','burgundy','scotland','hungary','bohemia'];
const missingCountries=required.filter((id)=>!catalog.countries.some((country)=>country.id===id));
const missingTerritories=required.filter((id)=>!land.some((province)=>province.owner===id));
const missingCapitals=required.filter((id)=>!map.capitals.some((capital)=>capital.countryId===id));
const undocumentedOwners=land.filter((province)=>province.owner && (province.ownershipStatus!=='estimated'||province.confidence!=='låg'||province.geometryConfidence!=='låg'||!map.regions.some((region)=>region.id===province.regionId&&region.owner===province.owner&&region.source.length)));
const unexplainedGaps=unresolved.filter((province)=>!map.regions.some((region)=>region.id===province.regionId&&region.status==='unresolved'&&region.owner===null));
const pending:string[]=[];
if(undocumentedOwners.length) pending.push('Unmarked or undocumented estimated owner assignments');
if(unexplainedGaps.length) pending.push('Unexplained gaps in historical attribution');
if(missingCountries.length) pending.push('Missing requested main country identities');
if(missingTerritories.length) pending.push('Territorial coverage for requested main countries');
if(missingCapitals.length) pending.push('Supported main-country capital or residence positions');
if(unknownTerrain.length || unknownClimate.length) pending.push('Complete supported terrain and climate classification');
if(!map.crossings.length) pending.push('Named, checked strait links');
if(land.length!==map.settings.landProvinceTarget || map.provinces.length-land.length!==map.settings.seaZoneTarget) pending.push('Province budget differs from approved target');
const report={
  phase:'1b',complete:pending.length===0,landProvinces:land.length,seaZones:map.provinces.length-land.length,
  factualCountryRecords:catalog.countries.length,desiredCountryCount:'approximately 150',
  unresolvedOwners:unresolved.length,unexplainedGaps:unexplainedGaps.length,undocumentedOwners:undocumentedOwners.length,missingMainCountryRecords:missingCountries,missingMainTerritories:missingTerritories,missingMainCapitals:missingCapitals,
  representedCountryCount:new Set(land.flatMap((province)=>province.owner?[province.owner]:[])).size,
  ownershipPolicy:'approved documented estimates; disputed or unsupported areas remain unowned',
  unknownTerrain:unknownTerrain.length,unknownClimate:unknownClimate.length,
  geographicStraitLinks:map.crossings.length,
  pending,
};
console.log(JSON.stringify(report,null,2));
// Technical success must never be mistaken for a complete historical scenario.
if(pending.length) process.exitCode=2;
