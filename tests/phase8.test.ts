import {describe,it,expect,beforeAll} from 'vitest';
import {readFileSync} from 'node:fs';
import {mapSchema} from '../src/data/mapSchema';
import {loadCountryCatalog} from '../src/data/catalog';
import {loadGameConfig} from '../src/data/load';
import {buildCampaign,verifyCampaign,modPackageSchema,type CampaignRules} from '../src/data/mods';
import {readEnvelope,encodeSave} from '../src/save/localSave';
import {migrateWorld} from '../src/save/migrations';
import {createWorld} from '../src/sim/world';
import {SimulationFoundation} from '../src/sim/engine';
const map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),catalog=loadCountryCatalog(),config=loadGameConfig();
let rules:CampaignRules;
beforeAll(async()=>{rules=await buildCampaign(config,map,catalog);});
describe('Version two campaign separation',()=>{
 for(const version of [1,2,3,4,5,6])it(`preserves and rejects released version-one format ${version} instead of guessing a population migration`,async()=>{
  const bytes=new Uint8Array(readFileSync(new URL(`./fixtures/legacy/v${version}.saecula.gz`,import.meta.url))),before=Uint8Array.from(bytes);
  await expect(readEnvelope(bytes)).rejects.toThrow('V1_SAVE_REQUIRES_VERSION_ONE');expect(bytes).toEqual(before);
  expect(()=>migrateWorld({},version,rules,map)).toThrow('V1_SAVE_REQUIRES_VERSION_ONE');
 });
 it('rejects altered ledgers before replacing the open world',()=>{
  const engine=new SimulationFoundation(),initial=createWorld(config,map,rules.scenario);engine.handle({id:1,type:'loadCampaign',config,map,scenario:rules.scenario,world:initial});const before=JSON.stringify(engine.currentSession!.world),invalid=structuredClone(initial);invalid.countries.sweden!.treasury++;
  expect(engine.handle({id:2,type:'loadCampaign',config,map,scenario:rules.scenario,world:invalid}).type).toBe('error');expect(JSON.stringify(engine.currentSession!.world)).toBe(before);
 });
});
describe('Local data overlays and portable rules',()=>{
 it('validates merged data and saves the exact rules with their campaign',async()=>{
  const pack=modPackageSchema.parse({format:'saecula-mod',version:1,id:'patient-test',name:'Patient test',overlays:{'ai.json':{reserveMonths:6}}}),custom=await buildCampaign(config,map,catalog,pack);
  expect(custom.scenario.ai.reserveMonths).toBe(6);expect(custom.scenario.ai.normalCheats).toBe(false);expect(custom.scenario.fingerprint).not.toBe(rules.scenario.fingerprint);
  expect(await verifyCampaign(custom,map,catalog)).toEqual(custom);
  const envelope=await readEnvelope(await encodeSave(createWorld(config,map,custom.scenario),custom));expect(envelope.rules).toEqual(custom);
  const forged=structuredClone(custom);forged.scenario.ai.reserveMonths=7;await expect(verifyCampaign(forged,map,catalog)).rejects.toThrow('INVALID_MOD');
 });
 it('rejects unknown files, forbidden prototype keys, invalid balance and broken references',async()=>{
  expect(()=>modPackageSchema.parse({format:'saecula-mod',version:1,id:'bad',name:'Bad',overlays:{'script.js':{}}})).toThrow();
  const pack=(value:unknown)=>modPackageSchema.parse({format:'saecula-mod',version:1,id:'bad',name:'Bad',overlays:{'ai.json':value}});
  await expect(buildCampaign(config,map,catalog,pack({reserveMonths:-1}))).rejects.toThrow();
  await expect(buildCampaign(config,map,catalog,pack(JSON.parse('{"__proto__":{"polluted":true}}')))).rejects.toThrow('INVALID_MOD');
  expect(({} as Record<string,unknown>).polluted).toBeUndefined();
 });
});
