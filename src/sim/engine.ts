import {validEventCatalog} from '../data/eventCatalog';
import {validInteriorCatalog} from '../data/interiorCatalog';
import { commandSchema, type SimResponse, type Snapshot } from './protocol';
import {WorldSession} from './session';
import {createWorld} from './world';

/** Validated command boundary; clocks and rendering remain outside the core. */
export class SimulationFoundation {
  private snapshot: Snapshot | undefined;
  private countryIds = new Set<string>();
  private session:WorldSession|undefined;
  /** cloneSnapshots=false när svaret skickas med postMessage, som ändå kopierar: annars kopieras världen två gånger. */
  constructor(private readonly options:{cloneSnapshots:boolean}={cloneSnapshots:true}){}
  get currentSession(){return this.session;}

  handle(input: unknown): SimResponse {
    const parsed = commandSchema.safeParse(input);
    if (!parsed.success) {
      const id = typeof input === 'object' && input !== null && 'id' in input
        && typeof input.id === 'number' && Number.isSafeInteger(input.id) && input.id > 0 ? input.id : 0;
      return { id, type: 'error', code: 'INVALID_COMMAND' };
    }
    const command = parsed.data;
    if(command.type==='loadCampaign'){
      if(!validEventCatalog(command.scenario)||!validInteriorCatalog(command.scenario,command.map))return {id:command.id,type:'error',code:'INVALID_SAVE'};
      const candidate=new WorldSession(createWorld(command.config,command.map,command.scenario),command.scenario,command.map);
      const error=candidate.handle({id:command.id,type:'restore',world:command.world});
      if(error)return {id:command.id,type:'error',code:error};
      this.session=candidate;
      const world=structuredClone(candidate.world);
      return {id:command.id,type:'snapshot',snapshot:{phase:8,date:world.date,seed:world.seed,countryCount:new Set(Object.values(world.ownership).filter(Boolean)).size,provinceCount:world.provinceCount,ownership:{...world.ownership},world,navigation:candidate.navigation}};
    }
    if(command.type==='initialize'&&command.map&&command.scenario){if(!validEventCatalog(command.scenario)||!validInteriorCatalog(command.scenario,command.map))return {id:command.id,type:'error',code:'INVALID_COMMAND'};const ids=new Set(command.scenario.countries.map((country)=>country.id));if(command.map.provinces.some((province)=>province.owner!==null&&!ids.has(province.owner)))return {id:command.id,type:'error',code:'INVALID_OWNER'};this.session=new WorldSession(createWorld(command.config,command.map,command.scenario),command.scenario,command.map);}
    else if(command.type==='initialize')this.session=undefined;
    if(this.session){const error=this.session.handle(command);if(error)return {id:command.id,type:'error',code:error};const world=this.options.cloneSnapshots?structuredClone(this.session.world):this.session.world;return {id:command.id,type:'snapshot',snapshot:{phase:8,date:world.date,seed:world.seed,countryCount:new Set(Object.values(world.ownership).filter(Boolean)).size,provinceCount:world.provinceCount,ownership:{...world.ownership},world,...(command.type==='initialize'?{navigation:this.session.navigation}:{})}};}
    if (command.type === 'initialize') {
      const countryIds = new Set(command.countryIds ?? []);
      if (command.map?.provinces.some((province) => province.owner !== null && !countryIds.has(province.owner))) return { id: command.id, type: 'error', code: 'INVALID_OWNER' };
      this.countryIds = countryIds;
      this.snapshot = {
        phase: command.map ? '1b' : 0, date: command.config.startDate, seed: command.config.seed,
        countryCount: new Set(command.map?.provinces.map((province) => province.owner).filter(Boolean)).size,
        provinceCount: command.map?.provinces.length ?? 0,
        ...(command.map ? { ownership: Object.fromEntries(command.map.provinces.filter((province) => province.kind === 'land').map((province) => [province.id, province.owner])) } : {}),
      };
    }
    if (!this.snapshot) return { id: command.id, type: 'error', code: 'NOT_INITIALIZED' };
    if(!['initialize','inspect','setOwner'].includes(command.type))return {id:command.id,type:'error',code:'NOT_INITIALIZED'};
    if (command.type === 'setOwner') {
      if (!this.snapshot.ownership || !(command.provinceId in this.snapshot.ownership)) return { id: command.id, type: 'error', code: 'INVALID_PROVINCE' };
      if (command.owner !== null && !this.countryIds.has(command.owner)) return { id: command.id, type: 'error', code: 'INVALID_OWNER' };
      this.snapshot.ownership[command.provinceId] = command.owner;
      this.snapshot.countryCount = new Set(Object.values(this.snapshot.ownership).filter(Boolean)).size;
    }
    return { id: command.id, type: 'snapshot', snapshot: { ...this.snapshot, ...(this.snapshot.ownership ? { ownership: { ...this.snapshot.ownership } } : {}) } };
  }
}
