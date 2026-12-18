import {readFileSync,writeFileSync} from 'node:fs';
import {readEnvelope,encodeSave} from '../src/save/localSave';
import {worldSchema} from '../src/data/worldSchema';
import {mapSchema} from '../src/data/mapSchema';
import {WorldSession} from '../src/sim/session';
import {pendingPlayerEvent,eventChoiceQuote} from '../src/sim/systems/events';
import {researchQuote} from '../src/sim/systems/interior/rules';
const [input,output,mode]=process.argv.slice(2);if(!input||!output||!['ready','nearly-complete'].includes(mode??''))throw new Error('Usage: input output ready|nearly-complete');
const envelope=await readEnvelope(new Uint8Array(readFileSync(input)));if(!envelope.rules)throw new Error('Portable campaign rules required');
const rules=envelope.rules,map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),g=new WorldSession(worldSchema.parse(envelope.raw),rules.scenario,map),player=g.world.playerId;if(!player)throw new Error('Player required');g.handle({id:1,type:'setAiMode',enabled:false,spectator:false});
function resolveEvent(){const e=pendingPlayerEvent(g.world);if(!e)return;const definition=rules.scenario.events.events.find(item=>item.id===e.eventId)!;const option=definition.options.find(o=>!o.cost.coins&&Object.values(o.cost.power).every(n=>!n)&&!eventChoiceQuote(g.world,rules.scenario,e,o).error);if(!option||g.handle({id:2,type:'chooseEvent',instanceId:e.id,optionId:option.id}))throw new Error('No legal free event choice');}
if(mode==='ready'){
 let days=0;while(['administration','diplomacy','military'].some(track=>g.world.interior.countries[player]!.technology[track as 'administration']<2)){
  resolveEvent();for(const track of ['administration','diplomacy','military'] as const){if(g.world.interior.countries[player]!.technology[track]>=2)continue;const q=researchQuote(g.world,rules.scenario,player,track),c=g.world.countries[player]!;if(c.treasury>=q.coins&&c.power[track]>=q.power){const error=g.handle({id:3,type:'researchTechnology',track});if(error)throw new Error(error);}}
  if(++days>3653)throw new Error('Research preparation exceeded ten real years');g.advance(1);
 }
}else{
 const p=Object.values(g.world.provinces).find(p=>p.construction?.paidBy===player);if(!p?.construction)throw new Error('Real ongoing construction required');const remaining=p.construction.remainingDays;for(let day=1;day<remaining;day++){resolveEvent();g.advance(1);}
}
resolveEvent();g.world.paused=true;writeFileSync(output,await encodeSave(g.world,rules));console.log(JSON.stringify({mode,date:g.world.date,technology:g.world.interior.countries[player]!.technology,construction:Object.values(g.world.provinces).find(p=>p.construction)?.construction??null}));
