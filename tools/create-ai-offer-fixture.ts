/** Browser-test fixture: all state changes go through the real simulation core. */
import {readFileSync,writeFileSync} from 'node:fs';
import {decodeSave,encodeSave} from '../src/save/localSave';
import {mapSchema} from '../src/data/mapSchema';
import {loadCountryCatalog} from '../src/data/catalog';
import {validateScenarioData} from '../src/data/scenario';
import {emptyPeace} from '../src/data/diplomacySchema';
import {WorldSession} from '../src/sim/session';
const [input,output,kind]=process.argv.slice(2);if(!input||!output)throw new Error('Expected input and output save paths');
const world=await decodeSave(new Uint8Array(readFileSync(input))),map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),scenario={...validateScenarioData(),countries:loadCountryCatalog().countries,fingerprint:world.fingerprint};
const game=new WorldSession(world,scenario,map);game.handle({id:1,type:'setAiMode',enabled:false,spectator:false});
if(kind==='peace'){
 const declared=game.issueAs('novgorod',{id:2,type:'declareWar',targetId:'sweden',cause:'border',provinceId:'viborg'});if(declared)throw new Error(declared);game.advance(1461);const war=Object.values(game.world.diplomacy.wars).find((w)=>!w.ended)!;const error=game.issueAs('novgorod',{id:3,type:'offerPeace',warId:war.id,beneficiary:'self',terms:emptyPeace()});if(error||game.world.ai.peaceOffers.length!==1||war.ended)throw new Error(`Invalid peace fixture ${error}`);
}else{
 const error=game.issueAs('novgorod',{id:2,type:'diplomaticAction',targetId:'sweden',action:'alliance'});if(error||game.world.diplomacy.treaties.length||game.world.ai.diplomaticOffers.length!==1)throw new Error(`Invalid fixture ${error}`);
}
writeFileSync(output,await encodeSave(game.world));
