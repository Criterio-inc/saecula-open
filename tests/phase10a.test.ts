import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {mapSchema} from '../src/data/mapSchema';
import {loadGameConfig} from '../src/data/load';
import {loadCountryCatalog} from '../src/data/catalog';
import {validateScenarioData} from '../src/data/scenario';
import {createWorld} from '../src/sim/world';
import {WorldSession} from '../src/sim/session';
import {developmentPreview,economyBreakdown} from '../src/sim/systems/economy';
const map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),scenario={...validateScenarioData(),countries:loadCountryCatalog().countries,fingerprint:'phase10a-preview'};
describe('Development decision preview',()=>{
 it.each(['tax','production','manpower'] as const)('quotes %s without mutation and matches the actual paid order under current local conditions',kind=>{
  for(const occupied of [false,true]){
   const game=new WorldSession(createWorld(loadGameConfig(),map,scenario),scenario,map);game.handle({id:1,type:'chooseCountry',countryId:'sweden'});
   const world=game.world,p=world.provinces.varend!,country=world.countries.sweden!;p.autonomy=37;p.unrest=18;country.inflation=8;country.modifiers.tax=.15;country.modifiers.production=.2;
   if(occupied)world.military.controllers[p.id]='denmark';
   const serialized=JSON.stringify(world),before=economyBreakdown(world,'sweden',scenario.balance,scenario.military,undefined,scenario.diplomacy),cash=country.treasury,power=structuredClone(country.power);
   const quote=developmentPreview(world,'sweden',p.id,kind,scenario.balance,scenario.military,scenario.diplomacy);expect(quote.error).toBeNull();expect(JSON.stringify(world)).toBe(serialized);
   expect(game.handle({id:2,type:'developProvince',provinceId:p.id,kind})).toBeNull();const after=economyBreakdown(world,'sweden',scenario.balance,scenario.military,undefined,scenario.diplomacy);
   expect(after.net-before.net).toBe(quote.monthlyNetChange);expect(after.manpowerCapacity-before.manpowerCapacity).toBe(quote.manpowerCapacityChange);expect(country.treasury).toBe(cash-quote.cost);expect(country.power[quote.power]).toBe(power[quote.power]-scenario.balance.developmentPowerCost);
  }
 });
});
