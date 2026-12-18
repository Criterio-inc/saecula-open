import {readFileSync,writeFileSync} from 'node:fs';
import {readEnvelope,encodeSave} from '../src/save/localSave';
import {worldSchema} from '../src/data/worldSchema';
import {mapSchema} from '../src/data/mapSchema';
import {WorldSession} from '../src/sim/session';
import {topologyFor} from '../src/sim/systems/military/topology';
import {marketQuote} from '../src/sim/systems/market/orders';
// Continue an exported campaign through real commands. No stock, cash or date overrides.
const [input,output]=process.argv.slice(2);if(!input||!output)throw new Error('Expected input and output');
const envelope=await readEnvelope(new Uint8Array(readFileSync(input)));if(!envelope.rules)throw new Error('Campaign rules required');
const world=worldSchema.parse(envelope.raw),map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),scenario=envelope.rules.scenario,game=new WorldSession(world,scenario,map),topology=topologyFor(map);
if(game.handle({id:1,type:'restore',world}))throw new Error('Invalid input');game.handle({id:2,type:'setAiMode',enabled:false,spectator:false});
const buyer=world.playerId!,destinations=Object.keys(world.market!.warehouses).filter(p=>world.ownership[p]===buyer);let found=false;
for(const from of Object.keys(world.market!.warehouses)){
 const seller=world.ownership[from]!;if(seller===buyer)continue;
 for(const to of destinations){const terms={from,to,good:'grain' as const,quantity:50,price:150,months:12,keepReserve:true,replaces:null};if(marketQuote(world,scenario,topology,seller,terms).error)continue;
  if(game.issueAs(seller,{id:3,type:'marketPropose',terms}))throw new Error('Could not propose');found=true;break;
 }if(found)break;
}
if(!found||game.world.market!.offers.length!==1||game.world.market!.contracts.length)throw new Error('Expected one unanswered offer');
writeFileSync(output,await encodeSave(game.world,envelope.rules));console.log(JSON.stringify(game.world.market!.offers[0]));
