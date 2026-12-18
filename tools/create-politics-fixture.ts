import {readFileSync,writeFileSync} from 'node:fs';
import {readEnvelope,encodeSave} from '../src/save/localSave';
import {worldSchema} from '../src/data/worldSchema';
import {loadCountryCatalog} from '../src/data/catalog';
import {validateScenarioData} from '../src/data/scenario';
import {mapSchema} from '../src/data/mapSchema';
import {WorldSession} from '../src/sim/session';
import {daysBetween} from '../src/sim/systems/diplomacy/rules';

// Controlled UI fixture only. The named test grant is recorded in the existing
// ledger; every reform, payment, calendar step and event uses ordinary commands.
const [input,output,mode='continue']=process.argv.slice(2);
if(!input||!output||!['prepared','government','continue'].includes(mode))throw new Error('Expected input, output and mode');
const envelope=await readEnvelope(new Uint8Array(readFileSync(input))),saved=worldSchema.parse(envelope.raw),map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),scenario=envelope.rules?.scenario??{...validateScenarioData(),countries:loadCountryCatalog().countries,fingerprint:saved.fingerprint},game=new WorldSession(saved,scenario,map),id=saved.playerId;
if(!id||game.handle({id:1,type:'restore',world:saved}))throw new Error('Invalid fixture source');
game.handle({id:2,type:'setAiMode',enabled:false,spectator:false});
const world=game.world;
function resolveEvents(){for(const pending of [...world.events.pending])if(pending.countryId===id){const def=scenario.events.events.find(e=>e.id===pending.eventId)!,option=def.options.find(o=>!o.cost.coins&&Object.values(o.cost.power).every(n=>!n))!;if(game.handle({id:3,type:'chooseEvent',instanceId:pending.id,optionId:option.id}))throw new Error('Fixture event could not be resolved');}}
function advance(days:number){for(let i=0;i<days;i++){resolveEvents();game.advance(1);}resolveEvents();}
function grant(){const c=world.countries[id!]!;c.treasury+=100000;c.ledger.exerciseGrant+=100000;c.powerLedger.earned.administration+=500-c.power.administration;c.power.administration=500;}
if(mode==='continue'){
 const project=world.interior.countries[id]!.politics.project;if(!project)throw new Error('Expected pending project');
 for(let i=0;i<2000&&world.interior.countries[id]!.politics.project;i++)advance(1);
 if(world.interior.countries[id]!.politics.project)throw new Error('Project did not finish');
}else {
 grant();
 if(mode==='government'){
  for(const reformId of ['registers','estate-council']){
   const state=world.interior.countries[id]!.politics;if(state.cooldownUntil&&world.date<state.cooldownUntil)advance(daysBetween(world.date,state.cooldownUntil));
   grant();if(game.handle({id:4,type:'politicalReform',reformId}))throw new Error('Fixture reform failed');
   for(let i=0;i<2000&&state.project;i++)advance(1);if(state.project)throw new Error('Fixture project stalled');
  }
  const cooldown=world.interior.countries[id]!.politics.cooldownUntil;if(cooldown&&world.date<cooldown)advance(daysBetween(world.date,cooldown));
  grant();while(world.countries[id]!.stability<1)if(game.handle({id:5,type:'raiseStability'}))throw new Error('Fixture stability failed');
 }
}
world.paused=true;writeFileSync(output,await encodeSave(world,envelope.rules));console.log(JSON.stringify({date:world.date,mode,version:world.version,testGrantOnly:mode!=='continue',player:id,project:world.interior.countries[id]!.politics.project?.action??null}));
