import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {mapSchema} from '../src/data/mapSchema';
import {loadGameConfig} from '../src/data/load';
import {loadCountryCatalog} from '../src/data/catalog';
import {validateScenarioData} from '../src/data/scenario';
import {createWorld} from '../src/sim/world';
import {WorldSession} from '../src/sim/session';
import {validCivic,realmRank,stabilityCost} from '../src/sim/systems/civic';
import {provinceIncome,ledgerTreasury} from '../src/sim/systems/economy';
import {tradeOutput} from '../src/sim/systems/trade';
import {provinceSupply,movementDays} from '../src/sim/systems/military/rules';
import {topologyFor} from '../src/sim/systems/military/topology';
import {unrestBreakdown} from '../src/sim/systems/interior/rules';
import {encodeSave,decodeSave} from '../src/save/localSave';
const map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),config=loadGameConfig(),scenario={...validateScenarioData(),countries:loadCountryCatalog().countries,fingerprint:'civic-controlled-test'};
function game(id='sweden'){
 const g=new WorldSession(createWorld(config,map,scenario),scenario,map);g.handle({id:1,type:'chooseCountry',countryId:id});g.handle({id:2,type:'setAiMode',enabled:false,spectator:false});return g;
}
/** Explicit test budget, recorded in both ledgers; purchases still use normal commands. */
function prepare(g:WorldSession,id=g.world.playerId!){const c=g.world.countries[id]!;c.treasury+=200000;c.ledger.exerciseGrant+=200000;for(const kind of ['administration','diplomacy','military'] as const){c.powerLedger.earned[kind]+=500-c.power[kind];c.power[kind]=500;}for(const track of ['administration','diplomacy','military'] as const)for(let n=0;n<2;n++)expect(g.issueAs(id,{id:1,type:'researchTechnology',track})).toBeNull();}
describe('Original provincial construction',()=>{
 it('has no invented starting buildings and rejects unqualified purchases atomically',()=>{
  const g=game();expect(Object.values(g.world.provinces).every(p=>!p.buildings.length&&!p.construction)).toBe(true);const before=JSON.stringify(g.world);
  expect(g.handle({id:3,type:'buildProvince',provinceId:'varend',kind:'workshop'})).toBe('TECHNOLOGY_REQUIRED');expect(JSON.stringify(g.world)).toBe(before);
  expect(g.handle({id:4,type:'buildProvince',provinceId:'north-scania',kind:'roads'})).toBe('NOT_OWNED');expect(JSON.stringify(g.world)).toBe(before);
 });
 it('pays once, takes calendar days, then changes real production and trade output',()=>{
  const g=game();prepare(g);const p=g.world.provinces.varend!,c=g.world.countries.sweden!,beforeCash=c.treasury,before=provinceIncome(p,c,scenario.balance),output=tradeOutput(g.world,scenario.balance)[p.tradeGood!]!;
  expect(g.handle({id:3,type:'buildProvince',provinceId:p.id,kind:'workshop'})).toBeNull();expect(c.treasury).toBe(beforeCash-10000);expect(c.ledger.buildings).toBe(10000);expect(provinceIncome(p,c,scenario.balance)).toEqual(before);
  expect(g.handle({id:4,type:'buildProvince',provinceId:p.id,kind:'roads'})).toBe('LIMIT_REACHED');g.advance(239);expect(p.buildings).toEqual([]);expect(p.construction?.remainingDays).toBe(1);g.advance(1);expect(p.buildings).toEqual(['workshop']);expect(p.construction).toBeNull();expect(p.infrastructure.production).toBe(.15);expect(provinceIncome(p,c,scenario.balance).production).toBeGreaterThan(before.production);expect(tradeOutput(g.world,scenario.balance)[p.tradeGood!]!).toBeGreaterThan(output);expect(c.ledger.buildings).toBe(10000);expect(c.treasury).toBe(ledgerTreasury(c));expect(validCivic(g.world,scenario.balance)).toBe(true);
 });
 it('pauses under occupation and cancels on ownership change without refunding paid coins',()=>{
  const g=game();prepare(g);g.handle({id:3,type:'buildProvince',provinceId:'varend',kind:'counting-house'});const p=g.world.provinces.varend!;g.world.military.controllers[p.id]='denmark';g.advance(10);expect(p.construction?.remainingDays).toBe(180);g.world.military.controllers[p.id]='sweden';g.advance(1);expect(p.construction?.remainingDays).toBe(179);expect(g.handle({id:4,type:'setOwner',provinceId:p.id,owner:'denmark'})).toBeNull();expect(p.construction).toBeNull();expect(g.world.countries.sweden!.ledger.buildings).toBe(8000);expect(validCivic(g.world,scenario.balance)).toBe(true);
 });
 it('gives completed roads real supply and movement effects and the AI pays through the same command',()=>{
  const g=game();prepare(g);const p=g.world.provinces.varend!,terrain=map.provinces.find(p=>p.id==='varend')!.terrain,baseSupply=provinceSupply(p,terrain==='sea'?'unknown':terrain,scenario.military);
  expect(g.issueAs('sweden',{id:3,type:'buildProvince',provinceId:p.id,kind:'roads'})).toBeNull();g.advance(150);expect(provinceSupply(p,terrain==='sea'?'unknown':terrain,scenario.military)).toBeGreaterThan(baseSupply);
  expect(g.handle({id:4,type:'recruit',provinceId:p.id,unitType:'infantry'})).toBeNull();const f=Object.values(g.world.military.formations)[0]!,topology=topologyFor(map),roadDays=movementDays(g.world,f,'gotland',p.id,scenario.military,topology);p.infrastructure.movement=0;const ordinaryDays=movementDays(g.world,f,'gotland',p.id,scenario.military,topology);expect(roadDays).toBeLessThan(ordinaryDays);p.infrastructure.movement=.15;expect(validCivic(g.world,scenario.balance)).toBe(true);
 });
 it('continues an incomplete building across gzip restore and rejects forged effect caches',async()=>{
  const a=game();prepare(a);a.handle({id:3,type:'buildProvince',provinceId:'varend',kind:'roads'});a.advance(70);const saved=await decodeSave(await encodeSave(a.world)),b=game();expect(b.handle({id:4,type:'restore',world:saved})).toBeNull();a.advance(100);for(let i=0;i<100;i++)b.advance(1);expect(b.world).toEqual(a.world);const forged=structuredClone(b.world);forged.provinces.varend!.infrastructure.tax=1;expect(b.handle({id:5,type:'restore',world:forged})).toBe('INVALID_SAVE');
 });
});
describe('Declared game rank and republican tradition',()=>{
 it('derives game rank from current development without asserting a historical title',()=>{const g=game();expect(realmRank(g.world,'sweden',scenario.balance).rank).toBeLessThan(3);g.world.provinces.varend!.development!.tax+=400;expect(realmRank(g.world,'sweden',scenario.balance).rank).toBe(3);});
 it('charges republics the actual stability quote and exposes their unrest pressure',()=>{
  const g=game('venice'),c=g.world.countries.venice!;expect(c.republicanTradition).toBe(50);expect(g.world.countries.sweden!.republicanTradition).toBeNull();prepare(g);expect(g.handle({id:3,type:'centralize'})).toBeNull();expect(c.republicanTradition).toBe(47);expect(g.world.interior.countries.venice!.politics.project).not.toBeNull();c.republicanTradition=0;expect(stabilityCost(c,scenario.balance)).toBe(150);c.powerLedger.earned.administration+=500-c.power.administration;c.power.administration=500;expect(g.handle({id:4,type:'raiseStability'})).toBeNull();expect(c.power.administration).toBe(350);const p=Object.keys(g.world.ownership).find(id=>g.world.ownership[id]==='venice')!;expect(unrestBreakdown(g.world,scenario,p).reasons.find(r=>r.key==='unrestRepublic')?.value).toBe(.5);expect(validCivic(g.world,scenario.balance)).toBe(true);
 });
});
