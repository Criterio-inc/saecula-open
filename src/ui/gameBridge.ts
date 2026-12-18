import type {SimulationClient,GameAction} from '../worker/client';
import {useUIStore} from './store';
let client:SimulationClient|null=null;
export function attachGameClient(value:SimulationClient|null){client=value;}
export async function sendGame(action:GameAction){
  useUIStore.getState().setActionError(null);
  try{if(!client)throw new Error('NOT_INITIALIZED');const snapshot=await client.send(action);useUIStore.getState().setSnapshot(snapshot,action.type==='restore');return snapshot;}
  catch(error){useUIStore.getState().setActionError(error instanceof Error?error.message:'INVALID_COMMAND');return null;}
}
