import { describe, expect, it } from 'vitest';
import { loadGameConfig } from '../src/data/load';
import { gameConfigSchema } from '../src/data/schema';
import { SimulationFoundation } from '../src/sim/engine';
import { SeededRandom } from '../src/sim/random';
import { validateTranslations } from '../src/ui/i18n';

describe('Configuration boundaries', () => {
  it('validates the actual JSON and both language files', () => {
    expect(loadGameConfig().startDate).toBe('1444-01-01');
    expect(() => validateTranslations()).not.toThrow();
  });
  it.each(['1444-02-30', '1443-02-29', '1444-13-01', '01-01-1444'])('rejects invalid date %s', (startDate) => {
    expect(gameConfigSchema.safeParse({ ...loadGameConfig(), startDate }).success).toBe(false);
  });
  it('accepts a leap day and rejects an end year before the start', () => {
    expect(gameConfigSchema.safeParse({ ...loadGameConfig(), startDate: '1444-02-29' }).success).toBe(true);
    expect(gameConfigSchema.safeParse({ ...loadGameConfig(), endYear: 1443 }).success).toBe(false);
  });
  it('rejects unknown data fields and invalid seeds', () => {
    expect(gameConfigSchema.safeParse({ ...loadGameConfig(), unsupported: true }).success).toBe(false);
    for (const seed of [-1, 1.5, 0x100000000]) {
      expect(gameConfigSchema.safeParse({ ...loadGameConfig(), seed }).success).toBe(false);
    }
  });
});

describe('Seeded randomness', () => {
  it('reproduces 1,000 values with the same seed, including seed zero', () => {
    for (const seed of [0, 42, 0xffffffff]) {
      const first = new SeededRandom(seed);
      const second = new SeededRandom(seed);
      for (let i = 0; i < 1000; i++) {
        const value = first.next();
        expect(value).toBe(second.next());
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(1);
      }
    }
  });
  it('resumes the same sequence from serialized state', () => {
    const original = new SeededRandom(42);
    for (let i = 0; i < 127; i++) original.next();
    const resumed = new SeededRandom(JSON.parse(JSON.stringify(original.getState())) as number);
    for (let i = 0; i < 50; i++) expect(resumed.next()).toBe(original.next());
  });
  it('distinguishes seeds and rejects invalid values', () => {
    expect(new SeededRandom(42).next()).not.toBe(new SeededRandom(43).next());
    expect(() => new SeededRandom(NaN)).toThrow(RangeError);
  });
});

describe('Pure simulation foundation', () => {
  it('requires initialization before inspection', () => {
    expect(new SimulationFoundation().handle({ id: 3, type: 'inspect' })).toEqual({ id: 3, type: 'error', code: 'NOT_INITIALIZED' });
  });
  it('gives identical snapshots for identical commands and never advances time', () => {
    const first = new SimulationFoundation();
    const second = new SimulationFoundation();
    const command = { id: 1, type: 'initialize', config: loadGameConfig() };
    expect(first.handle(command)).toEqual(second.handle(command));
    for (let id = 2; id < 50; id++) {
      const response = first.handle({ id, type: 'inspect' });
      expect(response).toEqual(second.handle({ id, type: 'inspect' }));
      if (response.type === 'snapshot') expect(response.snapshot.date).toBe('1444-01-01');
    }
  });
  it('does not expose mutable internal state', () => {
    const engine = new SimulationFoundation();
    const response = engine.handle({ id: 1, type: 'initialize', config: loadGameConfig() });
    if (response.type !== 'snapshot') throw new Error('Missing snapshot');
    response.snapshot.date = '1800-01-01';
    const inspect = engine.handle({ id: 2, type: 'inspect' });
    expect(inspect.type === 'snapshot' && inspect.snapshot.date).toBe('1444-01-01');
  });
  it('rejects malformed commands without corrupting a valid state', () => {
    const engine = new SimulationFoundation();
    engine.handle({ id: 1, type: 'initialize', config: loadGameConfig() });
    expect(engine.handle({ id: 2, type: 'initialize', config: { seed: -1 } })).toEqual({ id: 2, type: 'error', code: 'INVALID_COMMAND' });
    expect(engine.handle(null)).toEqual({ id: 0, type: 'error', code: 'INVALID_COMMAND' });
    const inspect = engine.handle({ id: 3, type: 'inspect' });
    expect(inspect.type === 'snapshot' && inspect.snapshot.seed).toBe(42);
  });
});
