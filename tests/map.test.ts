import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import clipping from 'polygon-clipping';
import { mapSchema } from '../src/data/mapSchema';
import { contains, project, unproject, multiArea, simplifyLine, type Point, type MultiPolygon } from '../src/sim/geometry';
import { SimulationFoundation } from '../src/sim/engine';
import { loadGameConfig } from '../src/data/load';
import { ownershipBorders } from '../src/render/borders';
import { loadCountryCatalog } from '../src/data/catalog';

const map = mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json', import.meta.url), 'utf8')));
describe('Map geometry and topology', () => {
  it.each(([[18.06,59.33], [-21.9,64.1], [-5.3,35.9], [60,20]] as Point[]).map((point) => ({ point })))('round-trips coordinates $point', ({ point }) => {
    const result = unproject(project(point, [25,45]), [25,45]);
    expect(result[0]).toBeCloseTo(point[0], 8);
    expect(result[1]).toBeCloseTo(point[1], 8);
  });
  it('recognizes holes and excludes points outside a polygon', () => {
    const mask: MultiPolygon = [[[[0,0],[10,0],[10,10],[0,10],[0,0]], [[3,3],[7,3],[7,7],[3,7],[3,3]]]];
    expect(contains([1,1], mask)).toBe(true);
    expect(contains([5,5], mask)).toBe(false);
    expect(contains([15,5], mask)).toBe(false);
  });
  it('generates about 760 land provinces and over a hundred named sea zones, all nonempty', () => {
    expect(map.provinces.filter((province) => province.kind === 'land').length).toBeGreaterThanOrEqual(700);
    expect(map.provinces.filter((province) => province.kind === 'land').length).toBeLessThanOrEqual(800);
    expect(map.provinces.filter((province) => province.kind === 'sea').length).toBeGreaterThanOrEqual(100);
    for (const province of map.provinces) {
      expect(multiArea(province.geometry)).toBeGreaterThan(0);
      expect(contains(province.center, province.geometry)).toBe(true);
    }
  });
  it('covers each mask without significant gaps or overlap', () => {
    for (const kind of ['land','sea'] as const) {
      const expected = multiArea(kind === 'land' ? map.landMask : map.seaMask);
      const actual = map.provinces.filter((province) => province.kind === kind).reduce((sum, province) => sum + multiArea(province.geometry), 0);
      expect(Math.abs(actual - expected) / expected).toBeLessThan(0.00001);
    }
    const provinces = map.provinces.filter((province) => province.kind === 'land');
    for (let index = 0; index < 25; index++) {
      const first = provinces[index * 7]!;
      for (const id of first.neighbors) {
        const second = provinces.find((province) => province.id === id);
        if (second) expect(multiArea(clipping.intersection(first.geometry, second.geometry) as MultiPolygon)).toBeLessThan(0.1);
      }
    }
  });
  it('has symmetric known neighbor IDs and sea contact for every marked coast', () => {
    const byId = new Map(map.provinces.map((province) => [province.id, province]));
    expect(byId.size).toBe(map.provinces.length);
    for (const province of map.provinces) {
      expect(province.neighbors.length).toBeGreaterThan(0);
      for (const neighbor of province.neighbors) {
        expect(neighbor).not.toBe(province.id);
        expect(byId.get(neighbor)?.neighbors).toContain(province.id);
      }
      if (province.coast) expect(province.neighbors.some((id) => byId.get(id)?.kind === 'sea')).toBe(true);
    }
  });
  it('gives every land province an owner marked as a sourced 1444 judgement', () => {
    for (const province of map.provinces.filter((item) => item.kind === 'land')) {
      expect(province.owner).not.toBeNull();
      expect(province.ownershipStatus).toBe('estimated');
      expect(['hög','medel','låg']).toContain(province.confidence);
      expect(province.source.startsWith('map2:')).toBe(true);
    }
  });
  it('places key January 1444 holders and sources every displayed residence',()=>{
    const owner=(id:string)=>map.provinces.find((item)=>item.id===id)?.owner;
    expect(owner('gotland')).toBe('denmark');expect(owner('samland')).toBe('teutonic-order');expect(owner('constantinople')).toBe('byzantium');
    expect(owner('kiev')).toBe('lithuania');expect(owner('bohuslan')).toBe('norway');expect(owner('granada')).toBe('granada');
    for(const capital of map.capitals) {
      const province=map.provinces.find((item)=>item.id===capital.provinceId)!;
      expect(province.owner).toBe(capital.countryId);expect(contains(capital.position,province.geometry)).toBe(true);expect(capital.source.length).toBeGreaterThan(0);
    }
  });
  it('records named geographic crossings without assigning military rules',()=>{
    expect(map.crossings.length).toBeGreaterThan(0);
    for(const crossing of map.crossings) {
      expect(crossing.name?.sv.length).toBeGreaterThan(0);expect(crossing.confidence).toBe('medel');
      const from=map.provinces.find((province)=>province.id===crossing.from)!,to=map.provinces.find((province)=>province.id===crossing.to)!;
      expect(from.kind).toBe('land');expect(to.kind).toBe('land');expect(from.neighbors).toContain(to.id);expect(to.neighbors).toContain(from.id);
    }
  });
  it('preserves endpoints when simplifying and retains valid closed rings', () => {
    const line: Point[] = [[0,0],[1,0.001],[2,0.001],[3,0.001],[4,0]];
    expect(simplifyLine(line,0.01)).toEqual([[0,0],[4,0]]);
    const ring: Point[] = [[0,0],[1,0],[1,1],[0,1],[0,0]];
    expect(simplifyLine(ring,100)).toEqual(ring);
  });
});

describe('Ownership command and immediate borders', () => {
  it('changes current ownership through the pure core without changing geography', () => {
    const engine = new SimulationFoundation();
    const initialized=engine.handle({ id:1, type:'initialize', config:loadGameConfig(), map, countryIds:[...loadCountryCatalog().countries.map((country)=>country.id),'test-realm'] });
    if(initialized.type!=='snapshot') throw new Error('Failed to initialize');
    const province = map.provinces.find((item) => item.kind === 'land'&&item.owner!==null)!;
    const initial = ownershipBorders(map.provinces, initialized.snapshot.ownership??{});
    const response = engine.handle({ id:2, type:'setOwner', provinceId:province.id, owner:'test-realm' });
    expect(response.type).toBe('snapshot');
    if (response.type !== 'snapshot') throw new Error('Missing snapshot');
    expect(response.snapshot.ownership?.[province.id]).toBe('test-realm');
    expect(ownershipBorders(map.provinces, response.snapshot.ownership ?? {})).not.toEqual(initial);
    expect(map.provinces.find((item) => item.id === province.id)?.owner).toBe(province.owner);
    expect(engine.handle({ id:3,type:'setOwner',provinceId:'missing',owner:'test-realm' })).toEqual({ id:3,type:'error',code:'INVALID_PROVINCE' });
    expect(engine.handle({ id:4,type:'setOwner',provinceId:province.id,owner:'unknown-realm' })).toEqual({ id:4,type:'error',code:'INVALID_OWNER' });
  });
});
