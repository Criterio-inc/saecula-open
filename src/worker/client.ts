import type { GameConfig } from '../data/schema';
import type { AtlasMap } from '../data/mapSchema';
import { responseSchema, type SimCommand, type Snapshot } from '../sim/protocol';
import type {Scenario} from '../data/worldSchema';
export type GameAction=SimCommand extends infer C ? C extends SimCommand ? Omit<C,'id'> : never : never;

export interface WorkerPort {
  postMessage(message: SimCommand): void;
  addEventListener(type: string, listener: EventListener): void;
  removeEventListener(type: string, listener: EventListener): void;
  terminate(): void;
}

type Pending = { resolve: (snapshot: Snapshot) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };

export class SimulationClient {
  private nextId = 1;
  private closed = false;
  private pending = new Map<number, Pending>();
  private listeners=new Set<(snapshot:Snapshot)=>void>();
  private failures=new Set<()=>void>();

  constructor(private readonly port: WorkerPort, private readonly timeoutMs = 5000) {
    port.addEventListener('message', this.receive);
    port.addEventListener('error', this.fail);
    port.addEventListener('messageerror', this.fail);
  }

  initialize(config: GameConfig, map?: AtlasMap, countryIds?: string[],scenario?:Scenario): Promise<Snapshot> {
    return this.request({ id: this.nextId++, type: 'initialize', config, ...(map ? { map } : {}), ...(countryIds ? {countryIds} : {}),...(scenario?{scenario}:{}) });
  }
  send(action:GameAction):Promise<Snapshot>{return this.request({...action,id:this.nextId++} as SimCommand);}
  subscribe(listener:(snapshot:Snapshot)=>void){this.listeners.add(listener);return ()=>{this.listeners.delete(listener);};}
  subscribeFailure(listener:()=>void){this.failures.add(listener);return ()=>{this.failures.delete(listener);};}

  inspect(): Promise<Snapshot> {
    return this.request({ id: this.nextId++, type: 'inspect' });
  }

  setOwner(provinceId: string, owner: string | null): Promise<Snapshot> {
    return this.request({ id: this.nextId++, type: 'setOwner', provinceId, owner });
  }

  private request(command: SimCommand): Promise<Snapshot> {
    if (this.closed) return Promise.reject(new Error('WORKER_CLOSED'));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(command.id);
        reject(new Error('WORKER_TIMEOUT'));
      }, this.timeoutMs);
      this.pending.set(command.id, { resolve, reject, timer });
      try { this.port.postMessage(command); }
      catch { this.rejectAll(new Error('WORKER_SEND_FAILED')); }
    });
  }

  private receive: EventListener = (event) => {
    const parsed = responseSchema.safeParse((event as MessageEvent<unknown>).data);
    if (!parsed.success) { this.rejectAll(new Error('INVALID_WORKER_RESPONSE')); return; }
    const response = parsed.data;
    if(response.type==='snapshot')for(const listener of this.listeners)listener(response.snapshot);
    if(response.id===0)return;
    const entry = this.pending.get(response.id);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.pending.delete(response.id);
    if (response.type === 'error') entry.reject(new Error(response.code));
    else entry.resolve(response.snapshot);
  };

  private fail: EventListener = () => {for(const listener of this.failures)listener(); this.dispose(); };

  private rejectAll(error: Error) {
    for (const entry of this.pending.values()) {
      clearTimeout(entry.timer);
      entry.reject(error);
    }
    this.pending.clear();
  }

  dispose() {
    if (this.closed) return;
    this.closed = true;
    this.listeners.clear();
    this.failures.clear();
    this.rejectAll(new Error('WORKER_CLOSED'));
    this.port.removeEventListener('message', this.receive);
    this.port.removeEventListener('error', this.fail);
    this.port.removeEventListener('messageerror', this.fail);
    this.port.terminate();
  }
}

export function createSimulationClient(): SimulationClient {
  return new SimulationClient(new Worker(new URL('./simulation.worker.ts', import.meta.url), { type: 'module' }));
}
