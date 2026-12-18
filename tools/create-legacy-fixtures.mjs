// Rebuilds genuine historical-engine saves, never current worlds with fields removed.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,symlinkSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
const repo=resolve(import.meta.dirname,'..'),out=join(repo,'tests/fixtures/legacy');mkdirSync(out,{recursive:true});
const releases={1:'03971ff',2:'685e7a1',3:'7848896',4:'467ec2b',5:'a484a6d',6:'c472ea5'};
for(const [version,commit] of Object.entries(releases)){
 if(existsSync(join(out,`v${version}.saecula.gz`)))continue;
 const dir=mkdtempSync(join(tmpdir(),`saecula-v${version}-`));
 const archive=spawnSync('git',['archive',commit,'src','data','package.json'],{cwd:repo,maxBuffer:50_000_000});if(archive.status!==0)throw new Error('Git archive failed');
 const extraction=spawnSync('tar',['-x','-C',dir],{input:archive.stdout});if(extraction.status)throw new Error('Extraction failed');symlinkSync(join(repo,'node_modules'),join(dir,'node_modules'),'dir');
 const runner=`import {readFileSync,writeFileSync} from 'node:fs';
import {loadGameConfig} from './src/data/load.ts';import {loadCountryCatalog} from './src/data/catalog.ts';import {mapSchema} from './src/data/mapSchema.ts';import * as data from './src/data/scenario.ts';import {createWorld} from './src/sim/world.ts';import {WorldSession} from './src/sim/session.ts';import {encodeSave} from './src/save/localSave.ts';
const config=loadGameConfig(),map=mapSchema.parse(JSON.parse(readFileSync(new URL('./data/map.json',import.meta.url),'utf8'))),countries=loadCountryCatalog().countries;
const input={config:{startDate:config.startDate,endYear:config.endYear,seed:config.seed},map,countries,rulers:data.rulerCatalog,balance:data.balance};
for(const [key,value] of [['military',data.militaryBalance],['diplomacy',data.diplomacyBalance],['ai',data.aiBalance],['interior',data.interiorBalance],['knowledge',data.knowledge],['identity',data.identity],['eventsCatalog',data.eventsCatalog]])if(value)input[key]=value;
const scenario={...data.validateScenarioData(),countries,fingerprint:await data.fingerprint(input)},game=new WorldSession(createWorld(config,map,scenario),scenario,map);
const command=(c)=>{const error=game.handle({id:1,...c});if(error)throw new Error(JSON.stringify({c,error}));};command({type:'chooseCountry',countryId:'sweden'});
if(${version}>=4)command({type:'setAiMode',enabled:false,spectator:false});
game.advance(400);
if(${version}>=3)command({type:'declareWar',targetId:'denmark',cause:'border',provinceId:'p0266'});
if(${version}>=2)command({type:'recruit',provinceId:'p0312',unitType:'infantry'});
game.advance(7);game.world.paused=true;
writeFileSync(${JSON.stringify(join(out,`v${version}.saecula.gz`))},await encodeSave(game.world));
writeFileSync(${JSON.stringify(join(out,`v${version}.expected.json`))},JSON.stringify({commit:${JSON.stringify(commit)},fingerprint:scenario.fingerprint,date:game.world.date,rngState:game.world.rngState,playerId:game.world.playerId,ownership:game.world.ownership,rulers:game.world.rulers,countries:Object.fromEntries(Object.entries(game.world.countries).map(([id,c])=>[id,{treasury:c.treasury,ledger:c.ledger,power:c.power,powerLedger:c.powerLedger}]))},null,2)+'\\n');console.log(JSON.stringify({version:${version},commit:${JSON.stringify(commit)},fingerprint:scenario.fingerprint,date:game.world.date}));`;
 writeFileSync(join(dir,'fixture.mjs'),runner);const result=spawnSync(process.execPath,['--import','tsx','fixture.mjs'],{cwd:dir,encoding:'utf8',maxBuffer:2_000_000});process.stdout.write(result.stdout);if(result.status){process.stderr.write(result.stderr);throw new Error('Historical fixture failed');}
}
