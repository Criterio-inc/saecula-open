import {it,expect,vi,afterEach} from 'vitest';
import {readFileSync} from 'node:fs';
import {SimulationClient,type WorkerPort} from '../src/worker/client';
import {SimulationFoundation} from '../src/sim/engine';
import {mapSchema} from '../src/data/mapSchema';
import {loadCountryCatalog} from '../src/data/catalog';
import {loadGameConfig} from '../src/data/load';
import {buildCampaign} from '../src/data/mods';
import {encodeSave,writeSlot} from '../src/save/localSave';
import {createWorld} from '../src/sim/world';
import {WorldSession} from '../src/sim/session';
import {attachCampaignEnvironment,newCampaign,loadCampaign,currentCampaign,observeAutosave} from '../src/ui/campaign';
import type {SimCommand} from '../src/sim/protocol';
vi.mock('../src/save/localSave',async original=>({...await original<object>(),preserveOriginal:vi.fn(),writeSlot:vi.fn(),storeSave:vi.fn()}));
afterEach(()=>{attachCampaignEnvironment(null);vi.clearAllMocks();});
it('keeps same-rule campaign annual slots isolated during subscriber-before-resolution loads, including failed loads',async()=>{
 const map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),catalog=loadCountryCatalog(),config=loadGameConfig(),engine=new SimulationFoundation();
 const listeners=new Set<EventListener>();
 const port:WorkerPort={postMessage(command:SimCommand){const data=engine.handle(command);for(const listener of listeners)listener({data} as MessageEvent);},addEventListener(type,listener){if(type==='message')listeners.add(listener);},removeEventListener(_type,listener){listeners.delete(listener);},terminate(){}};
 const client=new SimulationClient(port);client.subscribe(observeAutosave);attachCampaignEnvironment({client,map,catalog,config});
 const a=await newCampaign();await client.send({type:'chooseCountry',countryId:'sweden'});
 const b=await buildCampaign(config,map,catalog),session=new WorldSession(createWorld(config,map,b.scenario),b.scenario,map);session.handle({id:1,type:'chooseCountry',countryId:'sweden'});session.world.ai.enabled=false;session.advance(407);const world=session.world;
 expect(world.date).toBe('1445-02-11');expect(a.scenario.fingerprint).toBe(b.scenario.fingerprint);expect(a.campaignId).not.toBe(b.campaignId);
 await loadCampaign(await encodeSave(world,b));await new Promise(resolve=>setTimeout(resolve,20));
 expect(currentCampaign()?.campaignId).toBe(b.campaignId);expect(writeSlot).not.toHaveBeenCalled();
 const invalid=structuredClone(world);invalid.countries.sweden!.treasury++;await expect(loadCampaign(await encodeSave(invalid,a))).rejects.toThrow();expect(currentCampaign()?.campaignId).toBe(b.campaignId);
 // A genuine older campaign can be loaded, and its subsequent elapsed year is
 // allowed through the observer after the transition guard has been released.
 await loadCampaign(await encodeSave(engine.currentSession!.world,a));
 const snapshot=await client.send({type:'inspect'});observeAutosave({...snapshot,world:{...snapshot.world!,date:'1446-01-01'}});
 await vi.waitFor(()=>expect(writeSlot).toHaveBeenCalledTimes(1));expect(vi.mocked(writeSlot).mock.calls[0]![0].id).toBe(`auto:${a.campaignId}:${1446%3}`);client.dispose();
},30000);
