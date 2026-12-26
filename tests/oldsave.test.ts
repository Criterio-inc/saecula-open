import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {mapSchema} from '../src/data/mapSchema';
import {loadCountryCatalog} from '../src/data/catalog';
import {verifyCampaign} from '../src/data/mods';
import {readEnvelope,encodeSave} from '../src/save/localSave';
import {migrateWorld} from '../src/save/migrations';
import {WorldSession} from '../src/sim/session';
const map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),catalog=loadCountryCatalog(),bytes=new Uint8Array(readFileSync(new URL('./fixtures/sparning-0.4.4.saecula.gz',import.meta.url)));
/** Samma steg som loadCampaign i src/ui/campaign.ts. */
async function open(file:Uint8Array){const envelope=await readEnvelope(file),rules=await verifyCampaign(envelope.rules!,map,catalog),raw=envelope.raw as {fingerprint:string};if(raw.fingerprint===envelope.rules!.scenario.fingerprint)raw.fingerprint=rules.scenario.fingerprint;return {rules,world:migrateWorld(raw,envelope.version,rules,map).world};}
describe('En kampanj sparad i 0.4.4',()=>{
 it('går att öppna, spela vidare med sina egna regler, spara och öppna igen',async()=>{
  const {rules,world}=await open(bytes);expect(world.date).toBe('1446-01-01');expect(world.court.line).toEqual({});expect(rules.scenario.military.startingArmyProvinces).toBe(0);
  const g=new WorldSession(world,rules.scenario,map);g.advance(200);expect(g.world.date>'1446-07-01').toBe(true);
  const again=await open(await encodeSave(g.world,rules));expect(again.world).toEqual(JSON.parse(JSON.stringify(g.world)));
 },60000);
 it('avvisas fortfarande om filens regler är ändrade',async()=>{const envelope=await readEnvelope(bytes),forged=structuredClone(envelope.rules!);forged.scenario.ai.reserveMonths=7;await expect(verifyCampaign(forged,map,catalog)).rejects.toThrow('INVALID_MOD');});
});
