import {saveFile} from './desktop';
import type {SimulationClient} from '../worker/client';
import type {AtlasMap} from '../data/mapSchema';
import type {GameConfig} from '../data/schema';
import type {ReturnTypeOfCatalog} from './catalogTypes';
import {buildCampaign,verifyCampaign,type CampaignRules,type ModPackage} from '../data/mods';
import {activateScenario} from '../data/scenario';
import {createWorld} from '../sim/world';
import type {MigrationReport} from '../save/migrations';
import {encodeSave,readEnvelope,writeSlot,storeSave,preserveOriginal,type SaveSlot} from '../save/localSave';
import {useUIStore} from './store';
import {pendingPlayerEvent} from '../sim/systems/events';
import type {Snapshot} from '../sim/protocol';

let environment:{client:SimulationClient;map:AtlasMap;catalog:ReturnTypeOfCatalog;config:GameConfig}|null=null;
let active:CampaignRules|null=null;
let transitions=0;
let savedYear=0,autoRunning=false,queued:{snapshot:Snapshot;rules:CampaignRules}|null=null,autoRetryAt=0;
export function attachCampaignEnvironment(value:typeof environment){environment=value;if(!value){active=null;queued=null;}}
export function currentCampaign(){return active;}
function requireEnvironment(){if(!environment)throw new Error('NOT_INITIALIZED');return environment;}
function activate(rules:CampaignRules,snapshot:Snapshot,preserveContext=false){
 active=rules;savedYear=Number(snapshot.world!.date.slice(0,4));autoRetryAt=0;activateScenario(rules.scenario);
 const state=useUIStore.getState();state.setDemoJourney(null);state.setCampaignLabel(rules.modName);if(!preserveContext){state.selectProvince(null);state.selectFormation(null);state.setCountryTab('government');state.selectCountry(snapshot.world!.playerId);}state.setTradeRoute(null);state.setEventOpen(false);state.setSnapshot(snapshot,true);if(pendingPlayerEvent(snapshot.world!))state.setEventOpen(true);state.setActionError(null);state.setAutosaveStatus('idle');
}
export async function newCampaign(pack?:ModPackage,seed?:number){
 const env=requireEnvironment(),config={...env.config,...(seed!==undefined?{seed}:{})};
 const rules=await buildCampaign(config,env.map,env.catalog,pack);
 transitions++;
 try{const snapshot=await env.client.send({type:'loadCampaign',config:rules.config,map:env.map,scenario:rules.scenario,world:createWorld(config,env.map,rules.scenario)});
 activate(rules,snapshot);useUIStore.getState().setMigrationNotice(null);useUIStore.getState().setScreen('atlas');return rules;}finally{transitions--;}
}
export async function loadCampaign(bytes:Uint8Array):Promise<MigrationReport|null>{
 const env=requireEnvironment(),envelope=await readEnvelope(bytes);
 const rules=envelope.rules?await verifyCampaign(envelope.rules,env.map,env.catalog):await buildCampaign(env.config,env.map,env.catalog);
 const world=envelope.raw as {fingerprint?:string};if(envelope.rules&&world.fingerprint===envelope.rules.scenario.fingerprint)world.fingerprint=rules.scenario.fingerprint;
 const {migrateWorld}=await import('../save/migrations');
 const migrated=migrateWorld(envelope.raw,envelope.version,rules,env.map);
 // Back up imported bytes before mutation. If storage is unavailable the live world remains intact.
 await preserveOriginal(bytes);
 const preserveContext=Boolean(active?.campaignId&&active.campaignId===rules.campaignId);
 // The worker publishes to subscribers before its request promise resolves. Keep the
 // outgoing campaign's annual slots isolated until the new rules are active.
 transitions++;
 try{const snapshot=await env.client.send({type:'loadCampaign',config:rules.config,map:env.map,scenario:rules.scenario,world:migrated.world});
 activate(rules,snapshot,preserveContext);useUIStore.getState().setMigrationNotice(migrated.report?{report:migrated.report,original:Uint8Array.from(bytes)}:null);useUIStore.getState().setScreen('atlas');return migrated.report;}finally{transitions--;}
}
export async function saveCampaign(name:string,exportFile=false):Promise<{slot:SaveSlot;localSaved:boolean}>{
 const env=requireEnvironment();if(!active)throw new Error('NOT_INITIALIZED');
 const snapshot=await env.client.send({type:'timeControl',paused:true});if(!snapshot.world?.playerId)throw new Error('NO_PLAYER');
 const world=snapshot.world,bytes=await encodeSave(world,active);
 const slot:SaveSlot={version:11,id:crypto.randomUUID(),name:name.trim().slice(0,80)||world.date,date:world.date,playerId:world.playerId,exercise:world.military.exercise,automatic:false,savedAt:Date.now(),bytes,fingerprint:world.fingerprint};
 if(exportFile)downloadSave(bytes,`Saecula-${world.date}.saecula.gz`);
 try{await writeSlot(slot);await storeSave(bytes,world.military.exercise);return {slot,localSaved:true};}
 catch(error){if(!exportFile)throw error;return {slot,localSaved:false};}
}
export function downloadSave(bytes:Uint8Array,name:string){return saveFile(name,bytes,'application/gzip');}
export function observeAutosave(snapshot:Snapshot){
 const world=snapshot.world;if(transitions>0||!active||!world?.playerId||world.military.exercise||Date.now()<autoRetryAt||world.fingerprint!==active.scenario.fingerprint||Number(world.date.slice(0,4))<=savedYear)return;
 queued={snapshot,rules:active};if(autoRunning)return;void flushAutosave();
}
async function flushAutosave(){
 autoRunning=true;
 while(queued){const {snapshot,rules}=queued;queued=null;const world=snapshot.world!,year=Number(world.date.slice(0,4));if(active===rules&&year<=savedYear)continue;useUIStore.getState().setAutosaveStatus('saving');
  try{const bytes=await encodeSave(world,rules);await writeSlot({version:11,id:`auto:${rules.campaignId}:${year%3}`,name:String(year),date:world.date,playerId:world.playerId,exercise:false,automatic:true,savedAt:Date.now(),bytes,fingerprint:world.fingerprint});if(active===rules){savedYear=year;useUIStore.getState().setAutosaveStatus('saved');}}
  catch{if(active===rules){useUIStore.getState().setAutosaveStatus('failed');autoRetryAt=Date.now()+30000;}queued=null;break;}
 }
 autoRunning=false;
}
