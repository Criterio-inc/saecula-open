import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadGameConfig } from '../src/data/load';
import { SimulationClient, type WorkerPort } from '../src/worker/client';
import type { SimCommand } from '../src/sim/protocol';

class FakePort implements WorkerPort {
  sent: SimCommand[] = [];
  listeners = new Map<string, Set<EventListener>>();
  terminated = false;
  postMessage(message: SimCommand) { this.sent.push(message); }
  addEventListener(type: string, listener: EventListener) {
    const set = this.listeners.get(type) ?? new Set<EventListener>();
    set.add(listener);
    this.listeners.set(type, set);
  }
  removeEventListener(type: string, listener: EventListener) { this.listeners.get(type)?.delete(listener); }
  terminate() { this.terminated = true; }
  reply(data: unknown) {
    for (const listener of this.listeners.get('message') ?? []) listener({ data } as MessageEvent<unknown>);
  }
}

const snapshot = { phase: 0, date: '1444-01-01', seed: 42, countryCount: 0, provinceCount: 0 };
afterEach(() => vi.useRealTimers());

describe('Worker transport', () => {
  it('matches out-of-order replies to their request IDs', async () => {
    const port = new FakePort();
    const client = new SimulationClient(port);
    const first = client.initialize(loadGameConfig());
    const second = client.inspect();
    port.reply({ id: 2, type: 'snapshot', snapshot: { ...snapshot, seed: 43 } });
    port.reply({ id: 1, type: 'snapshot', snapshot });
    expect((await first).seed).toBe(42);
    expect((await second).seed).toBe(43);
    client.dispose();
  });
  it('rejects an unanswered request at the timeout', async () => {
    vi.useFakeTimers();
    const client = new SimulationClient(new FakePort(), 100);
    const result = expect(client.inspect()).rejects.toThrow('WORKER_TIMEOUT');
    await vi.advanceTimersByTimeAsync(100);
    await result;
    client.dispose();
  });
  it('rejects pending work and removes listeners on disposal', async () => {
    const port = new FakePort();
    const client = new SimulationClient(port);
    const result = expect(client.inspect()).rejects.toThrow('WORKER_CLOSED');
    client.dispose();
    client.dispose();
    await result;
    expect(port.terminated).toBe(true);
    expect([...port.listeners.values()].every((listeners) => listeners.size === 0)).toBe(true);
    await expect(client.inspect()).rejects.toThrow('WORKER_CLOSED');
  });
  it('surfaces engine rejection and invalid response data', async () => {
    const port = new FakePort();
    const client = new SimulationClient(port);
    const rejected = expect(client.inspect()).rejects.toThrow('NOT_INITIALIZED');
    port.reply({ id: 1, type: 'error', code: 'NOT_INITIALIZED' });
    await rejected;
    const invalid = expect(client.inspect()).rejects.toThrow('INVALID_WORKER_RESPONSE');
    port.reply({ broken: true });
    await invalid;
    client.dispose();
  });
});
