import {readFileSync,writeFileSync} from 'node:fs';
import {decodeSave,encodeSave} from '../src/save/localSave';
import {loadCountryCatalog} from '../src/data/catalog';
import {mapSchema} from '../src/data/mapSchema';
import {validateScenarioData} from '../src/data/scenario';
import {WorldSession} from '../src/sim/session';
import {pendingPlayerEvent,eventChoiceQuote} from '../src/sim/systems/events';
import {developmentCost} from '../src/sim/systems/economy';
import {validPhase7} from '../src/data/eventCatalog';

// Browser fixtures continue an actual exported world through the normal core.
// No money, powers, event instances, flags, identities or dates are fabricated.
const [input,output,mode='pending']=process.argv.slice(2);
if(!input||!output||!['pending','reformation'].includes(mode))throw new Error('Expected input output pending|reformation');
const world=await decodeSave(new Uint8Array(readFileSync(input))),map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),scenario={...validateScenarioData(),countries:loadCountryCatalog().countries,fingerprint:world.fingerprint},game=new WorldSession(world,scenario,map);
if(game.handle({id:1,type:'restore',world}))throw new Error('Invalid source');game.handle({id:2,type:'setAiMode',enabled:false,spectator:false});
let developed=false,developmentCount=0,found=false;
for(let day=0;day<60000;day++){
 const pending=pendingPlayerEvent(game.world),event=scenario.events.events.find((e)=>e.id===pending?.eventId);
 if(pending&&event){
  if(mode==='reformation'&&event.id==='reform-disputation'||mode==='pending'&&developed&&scenario.balance.goods.some((g)=>game.world.trade.prices[g.id]!==g.price)&&event.options[0]!.effects.some((e)=>e.kind==='modifier')&&!eventChoiceQuote(game.world,scenario,pending,event.options[0]!).error){found=true;break;}
  const free=event.options.find((o)=>o.id==='decline')??event.options.find((o)=>!eventChoiceQuote(game.world,scenario,pending,o).error)!;if(game.handle({id:3,type:'chooseEvent',instanceId:pending.id,optionId:free.id}))throw new Error('Could not make explicit fixture choice');
 }
 const c=game.world.countries[game.world.playerId!]!,province=Object.values(game.world.provinces).find((p)=>game.world.ownership[p.id]===c.id&&p.development)!;
 if(developmentCount<8&&c.treasury>=developmentCost(province,c,scenario.balance)&&c.power.diplomacy>=scenario.balance.developmentPowerCost){if(game.handle({id:4,type:'developProvince',provinceId:province.id,kind:'production'}))throw new Error('Could not develop production');developed=true;developmentCount++;}
 game.advance(1);
 if(mode==='pending'&&game.world.date>'1464-01-01'||mode==='reformation'&&game.world.date>'1600-12-31')break;
}
if(!found||!validPhase7(game.world,scenario))throw new Error('Requested naturally generated event did not occur');
game.world.paused=true;writeFileSync(output,await encodeSave(game.world));console.log(JSON.stringify({mode,date:game.world.date,event:pendingPlayerEvent(game.world)?.eventId,developed,choices:game.world.events.totals.chosen}));
