// Startläget, marscherna och råden: det som gör att världen rör sig från första veckan.
import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {mapSchema} from '../src/data/mapSchema';
import {validateScenarioData} from '../src/data/scenario';
import {loadGameConfig} from '../src/data/load';
import {loadCountryCatalog} from '../src/data/catalog';
import {ledgerTreasury} from '../src/sim/systems/economy';
import {createWorld} from '../src/sim/world';
import {WorldSession} from '../src/sim/session';
import {topologyFor} from '../src/sim/systems/military/topology';
import {supplyCapacity} from '../src/sim/systems/military/rules';
import {planMarch} from '../src/sim/systems/military/march';
import {startingDevelopment} from '../src/sim/startingPosition';
import {councilDay} from '../src/ai/controller';
import {strategicCandidates,sharedCrown,peaceCandidates} from '../src/ai/strategy';
import {context} from '../src/ai/context';
import {activeWars,peaceAcceptance} from '../src/sim/systems/diplomacy/rules';
import {bestTerms} from '../src/sim/systems/diplomacy/settle';
import {decodeSave,encodeSave} from '../src/save/localSave';
const map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),topology=topologyFor(map);
const scenario={...validateScenarioData(),countries:loadCountryCatalog().countries,fingerprint:'starting-test'};
function game(id='sweden'){const g=new WorldSession(createWorld(loadGameConfig(),map,scenario),scenario,map);g.handle({id:1,type:'chooseCountry',countryId:id});g.world.ai.enabled=false;return g;}
describe('Utgångsläget 1444',()=>{
 it('ger varje rike med mark en här som marken kan föda, och ingen är större än åtta regementen',()=>{
  const w=createWorld(loadGameConfig(),map,scenario);
  for(const id of new Set(Object.values(w.ownership))){if(!id)continue;const own=Object.values(w.military.formations).filter((f)=>f.owner===id),men=own.reduce((n,f)=>n+f.units.length,0);expect(men,id).toBeGreaterThan(0);expect(men,id).toBeLessThanOrEqual(8);
   for(const f of own){expect(w.ownership[f.location],id).toBe(id);expect(f.units.length*1000,f.location).toBeLessThanOrEqual(Math.max(1000,supplyCapacity(w,f.location,scenario.military,topology)));}}
 });
 it('gör härarna gratis i kassan men tar deras folk ur landskapen',()=>{const w=createWorld(loadGameConfig(),map,scenario),sweden=w.countries.sweden!;const quiet=structuredClone(scenario);quiet.military.startingArmyProvinces=0;const bare=createWorld(loadGameConfig(),map,quiet);expect(sweden.treasury).toBe(bare.countries.sweden!.treasury);expect(sweden.treasury).toBe(ledgerTreasury(sweden));expect(sweden.manpower).toBeLessThan(bare.countries.sweden!.manpower);expect(Object.values(w.military.formations).filter((f)=>f.owner==='sweden').reduce((n,f)=>n+f.units.length,0)).toBeGreaterThan(3);});
 it('låter rika trakter vara rikare och fattiga fattigare, men aldrig under ett',()=>{const base={tax:3,production:3,manpower:3},sum=(d:typeof base)=>d.tax+d.production+d.manpower;const venice=startingDevelopment(map.capitals.find((c)=>c.countryId==='venice')!.provinceId,base);expect(sum(venice)).toBeGreaterThan(sum(base));for(const p of map.provinces)for(const value of Object.values(startingDevelopment(p.id,{tax:1,production:1,manpower:1})))expect(value).toBeGreaterThanOrEqual(1);});
});
describe('Marschera med klick',()=>{
 it('delar en här så att antalet man blir detsamma',()=>{const g=game(),f=Object.values(g.world.military.formations).find((x)=>x.owner==='sweden'&&x.units.length>=2)!,before=f.units.length,known=new Set(Object.keys(g.world.military.formations));
  expect(g.handle({id:2,type:'splitFormation',formationId:f.id})).toBeNull();const made=Object.values(g.world.military.formations).find((x)=>!known.has(x.id))!;expect(made.location).toBe(f.location);expect(made.units.length+g.world.military.formations[f.id]!.units.length).toBe(before);expect(made.units.length).toBeGreaterThan(0);});
 it('säger nej till att dela ett ensamt regemente',()=>{const g=game('byzantium'),f=Object.values(g.world.military.formations).find((x)=>x.owner==='byzantium')!;while(f.units.length>1)f.units.pop();expect(g.handle({id:2,type:'splitFormation',formationId:f.id})).not.toBeNull();});
 it('räknar ut väg och dagar innan ordern ges och nekar en marsch genom ett främmande rike',()=>{const g=game(),f=Object.values(g.world.military.formations).find((x)=>x.owner==='sweden')!,own=Object.keys(g.world.ownership).filter((p)=>g.world.ownership[p]==='sweden'&&p!==f.location);
  const good=own.map((p)=>planMarch(g.world,f,p,scenario.military,topology)).find((p)=>p&&p.route.length>1);expect(good!.days).toBeGreaterThan(0);
  const paris=map.capitals.find((c)=>c.countryId==='france')!.provinceId;expect(planMarch(g.world,f,paris,scenario.military,topology)).toBeNull();expect(g.handle({id:2,type:'moveFormation',formationId:f.id,targetId:paris})).not.toBeNull();});
 it('byter mål mitt i en marsch utan att hären hoppar',()=>{const g=game(),f=Object.values(g.world.military.formations).find((x)=>x.owner==='sweden')!,near=topology.landNeighbors(f.location).filter((p)=>g.world.ownership[p]==='sweden');expect(near.length).toBeGreaterThan(0);
  expect(g.handle({id:2,type:'moveFormation',formationId:f.id,targetId:near[0]!})).toBeNull();g.advance(1);const at=g.world.military.formations[f.id]!.location,back=near[1]??topology.landNeighbors(near[0]!).find((p)=>g.world.ownership[p]==='sweden'&&p!==at)!;const reply=g.handle({id:3,type:'moveFormation',formationId:f.id,targetId:back});expect(g.world.military.formations[f.id]!.location).toBe(at);expect(reply).toBeNull();expect(g.world.military.formations[f.id]!.route.at(-1)).toBe(back);expect(g.handle({id:4,type:'moveFormation',formationId:f.id,targetId:at})).toBeNull();expect(g.world.military.formations[f.id]!.route).toEqual([]);});
});
describe('Råden sammanträder på olika dagar',()=>{
 it('sprider rikenas beslut över månaden men ger varje rike samma dag varje gång',()=>{const days=scenario.countries.map((c)=>councilDay(c.id,42));expect(new Set(days).size).toBeGreaterThan(15);for(const d of days){expect(d).toBeGreaterThanOrEqual(1);expect(d).toBeLessThanOrEqual(28);}expect(councilDay('sweden',42)).toBe(councilDay('sweden',42));});
 it('låter aldrig riken med samma kung vilja ha krig med varandra',()=>{const g=game();g.advance(400);const ctx=context(g.world,scenario,topology);if(sharedCrown(g.world,'sweden','denmark'))expect(strategicCandidates(ctx,'denmark').some((c)=>c.action==='declareBorderWar'&&c.target==='sweden')).toBe(false);expect(sharedCrown(g.world,'france','england')).toBe(false);});
});
describe('Sparat spel med hov och startarméer',()=>{it('kommer tillbaka exakt som det var',async()=>{const g=game();g.advance(200);const saved=await encodeSave(g.world),loaded=await decodeSave(saved);expect(loaded).toEqual(g.world);});});
describe('Freden når spelaren',()=>{
 const war=()=>{const g=game();expect(g.handle({id:2,type:'declareWar',targetId:'novgorod',cause:'none',provinceId:null})).toBeNull();const w=activeWars(g.world)[0]!;return {g,w};};
 it('låter en pressad fiende erbjuda något på egen hand och väntar på spelarens svar',()=>{const {g,w}=war();g.world.ai.enabled=true;g.world.date='1444-06-20';w.started='1444-01-02';w.battleScore=25;g.world.countries.novgorod!.treasury=200_000;g.world.countries.novgorod!.ledger.exerciseGrant+=200_000;w.score=40;w.days=170;
  const wish=peaceCandidates(context(g.world,scenario,topology),'novgorod').find((c)=>c.action==='concedePeace');expect(wish).toBeTruthy();expect(g.issueAs('novgorod',{...wish!.order,id:3} as never)).toBeNull();const offer=g.world.ai.peaceOffers[0]!;expect(offer.to).toBe('sweden');expect(offer.beneficiary).toBe('opponent');expect(offer.terms.reparations).toBeGreaterThan(0);expect(w.ended).toBeNull();
  const before=g.world.countries.sweden!.treasury;expect(g.handle({id:4,type:'respondAiOffer',offerId:offer.id,kind:'peace',accept:true})).toBeNull();expect(g.world.countries.sweden!.treasury).toBe(before+offer.terms.reparations);expect(w.ended).not.toBeNull();});
 it('räknar fram villkor som motparten säger ja till, och inget när de inte vill ha fred',()=>{const {g,w}=war();expect(bestTerms(g.world,scenario,w,'sweden')).toBeNull();w.score=60;w.days=200;const p=Object.keys(g.world.ownership).find((x)=>g.world.ownership[x]==='novgorod')!;g.world.military.controllers[p]='sweden';const terms=bestTerms(g.world,scenario,w,'sweden')!;expect(terms.provinces).toEqual([p]);expect(peaceAcceptance(g.world,scenario,w,'sweden',terms).score).toBeGreaterThan(0);expect(g.handle({id:5,type:'offerPeace',warId:w.id,beneficiary:'self',terms})).toBeNull();expect(g.world.ownership[p]).toBe('sweden');});
});
