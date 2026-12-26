import {z} from 'zod';
import {worldSchema,type World} from '../data/worldSchema';
import {fingerprint} from '../data/scenario';
import {campaignRulesSchema,type CampaignRules} from '../data/mods';
const envelopeSchema=z.strictObject({format:z.literal('saecula-save'),version:z.literal(11),sha256:z.string(),payload:z.string(),rules:campaignRulesSchema.nullable()});
export async function encodeSave(world:World,rules:CampaignRules|null=null):Promise<Uint8Array> {
 const payload=JSON.stringify(worldSchema.parse(world));
 const envelope=JSON.stringify({format:'saecula-save',version:11,sha256:await fingerprint({payload,rules}),payload,rules});
 return new Uint8Array(await new Response(new Blob([envelope]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
}
export async function readEnvelope(bytes:Uint8Array){
 if(bytes.byteLength>5_000_000)throw new Error('SAVE_TOO_LARGE');
 const reader=new Blob([Uint8Array.from(bytes)]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const chunks:Uint8Array[]=[];let size=0;
 while(true){const item=await reader.read();if(item.done)break;size+=item.value.length;if(size>10_000_000){await reader.cancel();throw new Error('SAVE_TOO_LARGE');}chunks.push(item.value);}
 const data=new Uint8Array(size);let offset=0;for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
 let raw:unknown;try{raw=JSON.parse(new TextDecoder().decode(data));}catch{throw new Error('INVALID_SAVE');}
 if(typeof raw!=='object'||raw===null||!('version' in raw)||typeof raw.version!=='number'||raw.version<1||raw.version>11)throw new Error('UNKNOWN_SAVE_VERSION');
 if(raw.version<=7)throw new Error('V1_SAVE_REQUIRES_VERSION_ONE');
 if(raw.version===8)throw new Error('TEN_B_SAVE_REQUIRES_RELEASE');
 if(raw.version===9)throw new Error('TEN_C_SAVE_REQUIRES_RELEASE');
 if(raw.version===10)throw new Error('TEN_D_SAVE_REQUIRES_RELEASE');
 if(raw.version===11){const value=envelopeSchema.parse(raw),written=raw as unknown as z.infer<typeof envelopeSchema>;/* Summan räknas på det som står i filen. Schemat fyller i nya fält med standardvärden, och då skulle äldre sparningar se skadade ut. */if(await fingerprint({payload:written.payload,rules:written.rules})!==value.sha256)throw new Error('SAVE_CHECKSUM_FAILED');const world=JSON.parse(value.payload) as {version?:number};return {version:world.version??0,raw:world as unknown,rules:written.rules};}
 throw new Error('UNKNOWN_SAVE_VERSION');
}
export async function decodeSave(bytes:Uint8Array):Promise<World>{const value=await readEnvelope(bytes);if(value.version!==11)throw new Error('UNKNOWN_SAVE_VERSION');return worldSchema.parse(value.raw);}
function openDatabase():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const request=indexedDB.open('saecula-local-saves',1);request.onupgradeneeded=()=>{request.result.createObjectStore('saves');};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(new Error('SAVE_STORAGE_FAILED'));});}
async function transaction<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore,resolve:(value:T)=>void,reject:(error:Error)=>void)=>void):Promise<T>{
 const db=await openDatabase();try{return await new Promise<T>((resolve,reject)=>{const tx=db.transaction('saves',mode);let value:T;let hasValue=false;run(tx.objectStore('saves'),item=>{value=item;hasValue=true;},reject);tx.oncomplete=()=>hasValue?resolve(value):reject(new Error('SAVE_STORAGE_FAILED'));tx.onerror=tx.onabort=()=>reject(new Error('SAVE_STORAGE_FAILED'));});}finally{db.close();}
}
export async function storeSave(bytes:Uint8Array,exercise=false){return transaction<void>('readwrite',(store,resolve)=>{const latest=exercise?'exercise-latest-v11':'latest-v11',backup=exercise?'exercise-previous-v11':'previous-v11',previous=store.get(latest);previous.onsuccess=()=>{if(previous.result)store.put(previous.result,backup);store.put(Uint8Array.from(bytes),latest);resolve();};});}
export async function readSave(exercise=false):Promise<Uint8Array>{return transaction('readonly',(store,resolve,reject)=>{const keys=exercise?['exercise-latest-v11','exercise-latest-v10','exercise-latest-v9','exercise-latest-v8','exercise-latest-v7','exercise-latest-v6','exercise-latest-v5']:['latest-v11','latest-v10','latest-v9','latest-v8','latest-v7','latest-v6','latest-v5','latest-v4','latest-v3','latest-v2','latest'];function read(index:number){const key=keys[index];if(!key){reject(new Error('NO_SAVE'));return;}const r=store.get(key);r.onsuccess=()=>r.result?(index===0?resolve(new Uint8Array(r.result)):reject(new Error(key.endsWith('-v10')?'TEN_D_SAVE_REQUIRES_RELEASE':key.endsWith('-v9')?'TEN_C_SAVE_REQUIRES_RELEASE':key.endsWith('-v8')?'TEN_B_SAVE_REQUIRES_RELEASE':'V1_SAVE_REQUIRES_VERSION_ONE'))):read(index+1);}read(0);});}
export interface SaveSlot {version?:number;id:string;name:string;date:string;playerId:string|null;exercise:boolean;automatic:boolean;savedAt:number;bytes:Uint8Array;fingerprint:string}
export async function writeSlot(slot:SaveSlot){return transaction<void>('readwrite',(store,resolve)=>{store.put(slot,`slot:${slot.id}`);resolve();});}
export async function listSaves():Promise<SaveSlot[]>{return transaction('readonly',(store,resolve)=>{const r=store.getAll();r.onsuccess=()=>resolve((r.result as unknown[]).filter((v):v is SaveSlot=>typeof v==='object'&&v!==null&&'id' in v&&'bytes' in v&&'savedAt' in v).sort((a,b)=>b.savedAt-a.savedAt));});}
export async function preserveOriginal(bytes:Uint8Array){const digest=await fingerprint(Array.from(bytes));return transaction<void>('readwrite',(store,resolve)=>{store.put(Uint8Array.from(bytes),`original:${digest}`);resolve();});}
