import { describe,expect,it } from 'vitest';
import { loadCountryCatalog } from '../src/data/catalog';
const catalog=loadCountryCatalog();

describe('Historical identity catalog',()=>{
  it('includes all 21 requested main countries with actual source references',()=>{
    const ids=['sweden','denmark','norway','england','france','castile','aragon','portugal','austria','poland','lithuania','muscovy','novgorod','ottomans','venice','genoa','brandenburg','burgundy','scotland','hungary','bohemia'];
    for(const id of ids){
      const country=catalog.countries.find((item)=>item.id===id);
      expect(country).toBeDefined();
      expect(country?.source.length).toBeGreaterThan(0);
      for(const reference of country?.source ?? []) expect(catalog.sources.some((source)=>source.id===reference)).toBe(true);
    }
  });
  it('models the Kalmar union without merging the three country identities',()=>{
    const union=catalog.unions.find((item)=>item.id==='kalmar-union');
    expect([...(union?.members ?? [])].sort()).toEqual(['denmark','norway','sweden']);
    for(const id of union?.members ?? []) expect(catalog.countries.find((country)=>country.id===id)?.union).toBe(union?.id);
  });
  it('keeps approved estimates low even when country identity is better established',()=>{
    for(const country of catalog.countries){
      expect(country.geometryConfidence).toBe(country.ownerAssignmentAllowed?'låg':'unresolved');
      expect(country.confidenceScope).toBe('identity-only');
    }
  });
});
