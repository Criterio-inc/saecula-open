import rawCountries from '../../data/countries.json';
import rawUnions from '../../data/unions.json';
import rawSources from '../../data/historical-sources.json';
import { countrySchema,unionSchema,historicalSourceSchema } from './countrySchema';

export function loadCountryCatalog() {
  const countries=countrySchema.array().parse(rawCountries);
  const unions=unionSchema.array().parse(rawUnions);
  const sources=historicalSourceSchema.array().parse(rawSources);
  const ids=new Set(countries.map((country)=>country.id));
  const references=new Set(sources.map((source)=>source.id));
  if(ids.size!==countries.length) throw new Error('Duplicate country IDs');
  for(const country of countries) for(const source of country.source) if(!references.has(source)) throw new Error(`Missing source: ${source}`);
  for(const union of unions) for(const member of union.members) if(!ids.has(member)) throw new Error(`Missing union member: ${member}`);
  return {countries,unions,sources};
}
