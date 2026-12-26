import {quietStart} from './quietStart';
import {marketProduction,warehouseProjection} from '../src/sim/systems/market/model';
import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {mapSchema} from '../src/data/mapSchema';
import {loadGameConfig} from '../src/data/load';
import {loadCountryCatalog} from '../src/data/catalog';
import {validateScenarioData} from '../src/data/scenario';
import {worldSchema,type Scenario,type CountryState} from '../src/data/worldSchema';
import {eventsCatalogSchema} from '../src/data/eventSchema';
import {validEventCatalog,validPhase7} from '../src/data/eventCatalog';
import {createWorld} from '../src/sim/world';
import {WorldSession} from '../src/sim/session';
import {eligibleEvents,chooseEvent,eventChoiceQuote,eventsDay,eventUtility,pendingPlayerEvent} from '../src/sim/systems/events';
import {economyBreakdown,ledgerTreasury} from '../src/sim/systems/economy';
import {tradeMonth,tradeRate} from '../src/sim/systems/trade';
import {changeRelation} from '../src/sim/systems/diplomacy/rules';
import {context} from '../src/ai/context';
import {strategicCandidates} from '../src/ai/strategy';
import {topologyFor} from '../src/sim/systems/military/topology';
import {SeededRandom} from '../src/sim/random';
import {encodeSave,decodeSave} from '../src/save/localSave';
import sv from '../data/locales/sv.json';
import en from '../data/locales/en.json';

const map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),base:Scenario=quietStart({...validateScenarioData(),countries:loadCountryCatalog().countries,fingerprint:'phase7-tests'});
function union(){const scenario=structuredClone(base);scenario.countries.find((c)=>c.id==='sweden')!.union='kalmar-union';scenario.countries.find((c)=>c.id==='denmark')!.union='kalmar-union';const g=new WorldSession(createWorld(loadGameConfig(),map,scenario),scenario,map);g.handle({id:1,type:'chooseCountry',countryId:'sweden'});return g;}
function game(){const scenario=structuredClone(base),g=new WorldSession(createWorld(loadGameConfig(),map,scenario),scenario,map);g.handle({id:1,type:'chooseCountry',countryId:'sweden'});g.handle({id:2,type:'setAiMode',enabled:false,spectator:false});return g;}
function fund(g:WorldSession,id='sweden'){const c=g.world.countries[id]!;c.treasury+=100000;c.ledger.eventReceived+=100000;for(const track of ['administration','diplomacy','military'] as const){c.powerLedger.earned[track]+=g.scenario.balance.powerCap-c.power[track];c.power[track]=g.scenario.balance.powerCap;}}
function queue(g:WorldSession,id:string,actor='sweden',provinceId:string|null='varend'){
 const event=g.scenario.events.events.find((e)=>e.id===id)!,instance={id:g.world.events.nextId++,countryId:actor,eventId:id,provinceId,created:g.world.date};g.world.events.pending.push(instance);g.world.events.countries[actor]!.seen[id]=g.world.date;g.world.events.countries[actor]!.lastEvent=g.world.date;g.world.events.totals.drawn++;return {event,instance};
}
function valid(g:WorldSession){worldSchema.parse(g.world);expect(validPhase7(g.world,g.scenario)).toBe(true);for(const c of Object.values(g.world.countries))expect(c.treasury).toBe(ledgerTreasury(c));}

describe('Original event data and legal choices',()=>{
 it('has 85 distinct original events, translated choices, safe exits and referenced historical anchors',()=>{
  expect(base.events.events).toHaveLength(85);expect(validEventCatalog(base)).toBe(true);expect(eventsCatalogSchema.safeParse(base.events).success).toBe(true);
  expect(base.events.events.filter((e)=>e.kind==='historical')).toHaveLength(12);expect(base.events.events.filter((e)=>e.conditions.trigger||e.conditions.sharedCrown!==undefined||e.conditions.flagAge).length).toBeGreaterThan(10);
  for(const event of base.events.events)for(const key of [event.titleKey,event.bodyKey,...event.options.map((o)=>o.titleKey)]){expect(sv[key as keyof typeof sv]).toBeTruthy();expect(en[key as keyof typeof en]).toBeTruthy();}
  const broken=structuredClone(base);broken.events.events[0]!.source=['missing'];expect(validEventCatalog(broken)).toBe(false);broken.events=structuredClone(base.events);broken.events.events[1]!.id=broken.events.events[0]!.id;expect(validEventCatalog(broken)).toBe(false);
 });
 it('can reach every authored event in a compatible world without giving it an unconditional date trigger',()=>{
  for(const event of base.events.events.filter((e)=>!e.conditions.trigger)){const g=event.conditions.sharedCrown?union():game(),w=g.world,c=event.conditions;w.date=`${Math.max(1444,c.yearMin)}-06-01`;const s=w.interior.countries.sweden!;for(const flag of c.flags)w.events.countries.sweden!.flags[flag]=w.date;if(c.flagAge)w.events.countries.sweden!.flags[c.flagAge.flag]='1444-01-01';if(c.flagAge)w.date='1836-01-01';if(c.countries&&!c.countries.includes('sweden')){for(const flag of [...c.flags,c.flagAge?.flag])if(flag)w.events.countries[c.countries[0]!]!.flags[flag]='1444-01-01';expect(eligibleEvents(w,g.scenario,c.countries[0]!,map).some((e)=>e.event.id===event.id),event.id).toBe(true);continue;}
   if(c.faith){s.faith=c.faith;s.faithOrigin='gameplay';}if(c.government)w.countries.sweden!.government=c.government as CountryState['government'];
   if(c.minTechnology)for(const track of ['administration','diplomacy','military'] as const)s.technology[track]=c.minTechnology;
   const p=w.provinces.varend!;if(c.good)p.tradeGood=c.good;if(c.minUnrest)p.unrest=c.minUnrest;if(c.minDevelopment)p.development!.tax+=c.minDevelopment;
   if(c.war==='war')expect(g.handle({id:3,type:'declareWar',targetId:'denmark',cause:'border',provinceId:'north-scania'})).toBeNull();
   expect(eligibleEvents(w,g.scenario,'sweden',map).some((e)=>e.event.id===event.id),event.id).toBe(true);
  }
 },60000);
 it('waits for an explicit human choice and rejects resuming through it',()=>{
  const g=game();g.scenario.events.balance.monthlyChance=1;g.advance(400);const event=pendingPlayerEvent(g.world)!;expect(event).toBeDefined();expect(g.world.events.totals.chosen).toBe(0);expect(g.world.paused).toBe(true);
  const before=JSON.stringify(g.world);expect(g.handle({id:3,type:'timeControl',paused:false})).toBe('EVENT_PENDING');expect(g.handle({id:4,type:'advanceDays',days:1})).toBe('EVENT_PENDING');expect(JSON.stringify(g.world)).toBe(before);
  const option=g.scenario.events.events.find((e)=>e.id===event.eventId)!.options.find((o)=>!o.cost.coins&&Object.values(o.cost.power).every((n)=>!n))!;expect(g.handle({id:5,type:'chooseEvent',instanceId:event.id,optionId:option.id})).toBeNull();expect(pendingPlayerEvent(g.world)).toBeUndefined();valid(g);
 });
 it('stops a worker-style batch on the same human decision day as daily commands',()=>{
  const a=game(),b=game();a.scenario.events.balance.monthlyChance=1;b.scenario.events.balance.monthlyChance=1;
  a.handle({id:3,type:'advanceDays',days:365});for(let i=0;i<365&&!pendingPlayerEvent(b.world);i++)b.handle({id:3,type:'advanceDays',days:1});expect(a.world).toEqual(b.world);
 });
 it('keeps impossible choices atomic and does not permit another realm to answer',()=>{
  const g=game(),{instance}=queue(g,'schoolroom');g.world.countries.sweden!.treasury=0;g.world.countries.sweden!.ledger.opening=0;const before=JSON.stringify(g.world);
  expect(chooseEvent(g.world,g.scenario,'denmark',instance.id,'support')).toBe('INVALID_EVENT');expect(chooseEvent(g.world,g.scenario,'sweden',instance.id,'missing')).toBe('INVALID_EVENT');expect(chooseEvent(g.world,g.scenario,'sweden',instance.id,'support')).toBe('INSUFFICIENT_FUNDS');expect(JSON.stringify(g.world)).toBe(before);
 });
 it('pays money and power once, applies production and preserves the money ledger',()=>{
  const g=game();fund(g);const {instance,event}=queue(g,'grain-register'),c=g.world.countries.sweden!,cash=c.treasury,power=c.power.administration,production=marketProduction(g.world,g.scenario.balance,'varend').reduce((n,v)=>n+v,0);
  expect(g.handle({id:3,type:'chooseEvent',instanceId:instance.id,optionId:'support'})).toBeNull();expect(c.treasury).toBe(cash-event.options[0]!.cost.coins);expect(c.power.administration).toBe(power-20);expect(marketProduction(g.world,g.scenario.balance,'varend').reduce((n,v)=>n+v,0)).toBeGreaterThan(production);expect(g.handle({id:4,type:'chooseEvent',instanceId:instance.id,optionId:'support'})).toBe('INVALID_EVENT');valid(g);
 });
 it('quotes actual clamped power and records offered overflow rather than losing accounting',()=>{
  const g=game();fund(g);const {instance,event}=queue(g,'translation-circle'),q=eventChoiceQuote(g.world,g.scenario,instance,event.options[0]!);expect(q.changes[0]!.amount).toBe(0);const c=g.world.countries.sweden!,earned=c.powerLedger.earned.diplomacy,overflow=c.powerLedger.overflow.diplomacy;
  chooseEvent(g.world,g.scenario,'sweden',instance.id,'support');expect(c.power.diplomacy).toBe(g.scenario.balance.powerCap);expect(c.powerLedger.earned.diplomacy-earned).toBe(30);expect(c.powerLedger.overflow.diplomacy-overflow).toBe(30);valid(g);
 });
 it('expires an actual modifier on its exact date and exposes no stale cache after restoring',async()=>{
  const g=game();fund(g);const initial=g.world.countries.sweden!.modifiers.research,{instance}=queue(g,'schoolroom');chooseEvent(g.world,g.scenario,'sweden',instance.id,'support');expect(g.world.countries.sweden!.modifiers.research).toBeCloseTo(initial+.07);
  g.advance(365);const copy=game();expect(copy.handle({id:3,type:'restore',world:await decodeSave(await encodeSave(g.world))})).toBeNull();g.advance(1460);copy.advance(1460);expect(copy.world).toEqual(g.world);expect(g.world.countries.sweden!.modifiers.research).toBe(initial);valid(g);
 });
 it('uses legal utility scores for AI and leaves human resources and pending choices alone',()=>{
  const g=game();fund(g,'denmark');g.world.ai.enabled=true;g.world.date='1444-01-02';const {instance,event}=queue(g,'schoolroom','denmark','north-scania'),human=structuredClone(g.world.countries.sweden),scores=event.options.map((o)=>eventUtility(g.world,g.scenario,instance,o).score);
  eventsDay(g.world,g.scenario,new SeededRandom(42),map);expect(g.world.countries.sweden).toEqual(human);expect(g.world.events.totals.aiChoices).toBe(1);expect(g.world.events.history.at(-1)!.score).toBe(Math.max(...scores));valid(g);
 });
 it('keeps reformation unavailable before 1517 and lets a later paid chain change institutions without mass conversion',()=>{
  const g=game();fund(g);expect(eligibleEvents(g.world,g.scenario,'sweden',map).some((e)=>e.event.id==='reform-disputation')).toBe(false);g.world.date='1530-01-01';const religions=structuredClone(g.world.interior.provinces);
  for(const id of ['reform-disputation','vernacular-pages','reformed-institution','confessional-council']){const {instance}=queue(g,id);expect(g.handle({id:3,type:'chooseEvent',instanceId:instance.id,optionId:'support'})).toBeNull();}
  expect(g.world.interior.countries.sweden!.faith).toBe('protestant');expect(g.world.interior.countries.sweden!.faithOrigin).toBe('gameplay');expect(g.world.interior.provinces).toEqual(religions);expect(g.world.events.countries.sweden!.flags['reform-settlement']).toBe('1530-01-01');valid(g);
 });
 it('allows preserving the old faith and closes a rejected debate without forcing a chain',()=>{
  const g=game();g.world.date='1530-01-01';const {instance}=queue(g,'reform-disputation');chooseEvent(g.world,g.scenario,'sweden',instance.id,'decline');g.world.events.countries.sweden!.lastEvent=null;expect(eligibleEvents(g.world,g.scenario,'sweden',map).some((e)=>['vernacular-pages','reformed-institution'].includes(e.event.id))).toBe(false);expect(g.world.interior.countries.sweden!.faith).toBe('catholic');valid(g);
 });
 it('does not change a mission religion underneath ongoing work',()=>{
  const g=game();fund(g);g.world.date='1530-01-01';g.handle({id:3,type:'startMission',provinceId:'varend'});const {instance}=queue(g,'reformed-institution'),before=JSON.stringify(g.world);expect(g.handle({id:4,type:'chooseEvent',instanceId:instance.id,optionId:'support'})).toBe('OPTION_UNAVAILABLE');expect(JSON.stringify(g.world)).toBe(before);
 });
 it('neutralises local consequences when a pending target is lost and retains an explicit safe exit',()=>{
  const g=game(),{instance}=queue(g,'grain-register'),unrest=g.world.provinces.varend!.unrest;g.handle({id:3,type:'setOwner',provinceId:'varend',owner:'denmark'});expect(instance.provinceId).toBeNull();expect(g.handle({id:4,type:'chooseEvent',instanceId:instance.id,optionId:'decline'})).toBeNull();expect(g.world.provinces.varend!.unrest).toBe(unrest);valid(g);
 });
 it('lapses an extinct realm’s pending event without pretending the player made a choice',()=>{
  const g=game();queue(g,'schoolroom');for(const [id,owner] of Object.entries(g.world.ownership))if(owner==='sweden')g.handle({id:3,type:'setOwner',provinceId:id,owner:'denmark'});expect(g.world.events.pending).toHaveLength(0);expect(g.world.events.totals.lapsed).toBe(1);expect(g.world.events.totals.chosen).toBe(0);valid(g);
 });
});

describe('Trade, prices and save invariants',()=>{
 it('posts household sales once and creates no extra legacy trade share',()=>{
  const g=game(),c=g.world.countries.sweden!,cash=c.treasury,quote=economyBreakdown(g.world,'sweden',g.scenario.balance);expect(quote.trade).toBe(0);g.advance(30);expect(c.ledger.trade).toBe(0);g.advance(1);expect(c.ledger.trade).toBe(0);expect(c.ledger.production).toBe(quote.production);expect(c.treasury).toBe(cash+quote.net);valid(g);
 });
 it('prioritizes basics and limits comfort purchases when prices rise',()=>{const g=game(),before=warehouseProjection(g.world,g.scenario.balance,'varend')!;for(const prices of Object.values(g.world.market!.prices))for(let i=0;i<13;i++)prices[i]=Math.floor(g.scenario.balance.goods[i]!.price*1.8);const after=warehouseProjection(g.world,g.scenario.balance,'varend')!;expect(after.spent).toBeLessThanOrEqual(after.budget);expect(after.supply).toBe(before.supply);expect(after.consumption.reduce((a,b)=>a+b,0)).toBeLessThan(before.consumption.reduce((a,b)=>a+b,0));});
 it('reduces actual output during occupation and blockade without granting a second trade income',()=>{const g=game(),b=g.scenario.balance,c=g.world.countries.sweden!,normal=tradeRate(g.world,c,b),before=marketProduction(g.world,b,'varend').reduce((a,b)=>a+b,0);expect(g.handle({id:3,type:'declareWar',targetId:'denmark',cause:'border',provinceId:'north-scania'})).toBeNull();expect(tradeRate(g.world,c,b)).toBeCloseTo(normal*b.trade.warFactor);g.world.military.controllers.varend='denmark';g.world.military.blockades.varend=['fixture-fleet'];expect(marketProduction(g.world,b,'varend').reduce((a,b)=>a+b,0)).toBeLessThan(before*.2);expect(economyBreakdown(g.world,'sweden',b).trade).toBe(0);c.government='merchant-republic';expect(tradeRate(g.world,c,b)).toBeCloseTo(normal*b.trade.warFactor*(1+b.trade.merchantBonus));});
 it('moves prices down with greater production while respecting bounds and history limits',()=>{
  const g=game(),b=g.scenario.balance;for(const p of Object.values(g.world.provinces))if(p.development)p.development.production*=100;
  for(let i=1;i<=60;i++){g.world.date=new Date(Date.UTC(1444,i,1)).toISOString().slice(0,10);tradeMonth(g.world,b);}
  expect(g.world.trade.history).toHaveLength(b.trade.historyMonths);for(const good of b.goods){expect(g.world.trade.prices[good.id]).toBeLessThan(good.price);expect(g.world.trade.prices[good.id]).toBeGreaterThanOrEqual(Math.ceil(good.price*b.trade.minimumPriceFactor));}valid(g);
 });
 it('uses model population as a demand indicator and raises bounded target prices',()=>{
  const g=game();for(const p of Object.values(g.world.provinces))if(p.population)p.population*=2;g.world.date='1444-02-01';tradeMonth(g.world,g.scenario.balance);expect(g.world.trade.demandIndex).toBe(2);for(const good of g.scenario.balance.goods)expect(g.world.trade.prices[good.id]).toBeGreaterThan(good.price);valid(g);
 });
 it('preserves pending choices, temporary effects, prices and RNG through a compressed continuation',async()=>{
  const a=game();fund(a);const {instance}=queue(a,'grain-register');chooseEvent(a.world,a.scenario,'sweden',instance.id,'support');a.advance(700);const b=game();expect(b.handle({id:3,type:'restore',world:await decodeSave(await encodeSave(a.world))})).toBeNull();a.advance(400);for(let i=0;i<40;i++)b.advance(10);expect(b.world).toEqual(a.world);valid(a);
 });
 it('rejects forged event references, derived effects, prices and initial trade baselines',()=>{
  const g=game();fund(g);const {instance}=queue(g,'schoolroom');chooseEvent(g.world,g.scenario,'sweden',instance.id,'support');
  for(const change of [(w:typeof g.world)=>{w.events.active[0]!.optionId='missing';},(w:typeof g.world)=>{w.trade.prices.grain=1;},(w:typeof g.world)=>{w.trade.baselinePopulation++;},(w:typeof g.world)=>{w.events.countries.sweden!.flags.missing=w.date;},(w:typeof g.world)=>{w.countries.sweden!.modifiers.research=0;}]){const forged=structuredClone(g.world);change(forged);expect(g.handle({id:4,type:'restore',world:forged})).toBe('INVALID_SAVE');}valid(g);
 });
 it('keeps exercise time independent of ordinary pending event choices',()=>{
  const g=game();queue(g,'schoolroom');expect(g.handle({id:3,type:'beginExercise'})).toBeNull();expect(pendingPlayerEvent(g.world)).toBeUndefined();expect(g.handle({id:4,type:'advanceDays',days:31})).toBeNull();expect(g.world.events.totals.drawn).toBe(1);valid(g);
 });
 it('does not propose the same alliance again while its rejected mission is still busy',()=>{
  const g=game();changeRelation(g.world,'sweden','novgorod',-100);expect(g.handle({id:3,type:'diplomaticAction',targetId:'novgorod',action:'alliance'})).toBeNull();expect(g.world.diplomacy.missions.some((m)=>m.action==='alliance')).toBe(true);changeRelation(g.world,'sweden','novgorod',200);
  const topology=topologyFor(map),candidates=()=>strategicCandidates(context(g.world,g.scenario,topology),'sweden');expect(candidates().some((c)=>c.action==='seekAlliance'&&c.target==='novgorod')).toBe(false);g.world.diplomacy.missions=[];expect(candidates().some((c)=>c.action==='seekAlliance'&&c.target==='novgorod')).toBe(true);
 });
});
