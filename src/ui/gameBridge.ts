import type {SimulationClient,GameAction} from '../worker/client';
import {useUIStore} from './store';
import {playEffect,type EffectName} from './audio';
/** Order som hörs när de går igenom. */
const SOUND:Partial<Record<GameAction['type'],EffectName>>={moveFormation:'march',recruit:'march',buildFort:'build',buildProvince:'build',developProvince:'build',enactDecree:'council-bell'};
let client:SimulationClient|null=null;
export function attachGameClient(value:SimulationClient|null){client=value;}
export async function sendGame(action:GameAction){
  useUIStore.getState().setActionError(null);
  try{if(!client)throw new Error('NOT_INITIALIZED');const snapshot=await client.send(action);useUIStore.getState().setSnapshot(snapshot,action.type==='restore');const sound=SOUND[action.type];if(sound)playEffect(sound);return snapshot;}
  catch(error){useUIStore.getState().setActionError(error instanceof Error?error.message:'INVALID_COMMAND');return null;}
}
