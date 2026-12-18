import {readFileSync,writeFileSync} from 'node:fs';
import {decodeSave,encodeSave} from '../src/save/localSave';
import {loadGameConfig} from '../src/data/load';
import {loadCountryCatalog} from '../src/data/catalog';
import {validateScenarioData} from '../src/data/scenario';
import {mapSchema} from '../src/data/mapSchema';
import {WorldSession} from '../src/sim/session';
import {activeRebellions} from '../src/sim/systems/interior/rules';

const [input,output,mode='prepared']=process.argv.slice(2);
if(!input||!output||!['prepared','rebellion','continue'].includes(mode))throw new Error('Expected input output and fixture mode');
const saved=await decodeSave(new Uint8Array(readFileSync(input))),map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),scenario={...validateScenarioData(),countries:loadCountryCatalog().countries,fingerprint:saved.fingerprint},game=new WorldSession(saved,scenario,map);
if(game.handle({id:1,type:'restore',world:saved}))throw new Error('Invalid fixture source');
game.handle({id:2,type:'setAiMode',enabled:false,spectator:false});
if(mode==='continue')game.advance(800);
else {
 game.handle({id:3,type:'chooseCountry',countryId:'sweden'});
 game.advance(7305); // Real monthly earnings and capped powers, no resource grants.
 if(mode==='rebellion'){
  for(const religion of ['orthodox','sunni','shia'])if(game.handle({id:4,type:'adoptFaith',religion}))throw new Error('Could not apply stress policy');
  if(game.handle({id:5,type:'setTaxRate',rate:'high'}))throw new Error('Could not set stress taxes');
  for(let i=0;i<36524&&!activeRebellions(game.world,'sweden').length;i++)game.advance(1);
  if(!activeRebellions(game.world,'sweden').length)throw new Error('No rebellion under normal rules');
 }
}
for(const event of [...game.world.events.pending])if(event.countryId===game.world.playerId){const definition=scenario.events.events.find((e)=>e.id===event.eventId)!;const free=definition.options.find((o)=>!o.cost.coins&&Object.values(o.cost.power).every((n)=>n===0))!;if(game.handle({id:7,type:'chooseEvent',instanceId:event.id,optionId:free.id}))throw new Error('Could not resolve fixture event');}
game.world.paused=true;writeFileSync(output,await encodeSave(game.world));
console.log(JSON.stringify({date:game.world.date,mode,rebellions:activeRebellions(game.world,'sweden').length,startDate:loadGameConfig().startDate}));
