import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {quietStart} from './quietStart';
import {mapSchema} from '../src/data/mapSchema';
import {validateScenarioData} from '../src/data/scenario';
import {loadGameConfig} from '../src/data/load';
import {loadCountryCatalog} from '../src/data/catalog';
import {createWorld} from '../src/sim/world';
import {WorldSession} from '../src/sim/session';
import {figures,writeYear} from '../src/ui/yearFigures';
const map=mapSchema.parse(JSON.parse(readFileSync(new URL('../data/map.json',import.meta.url),'utf8'))),scenario=quietStart({...validateScenarioData(),countries:loadCountryCatalog().countries,fingerprint:'yearbook'});
function game(){const g=new WorldSession(createWorld(loadGameConfig(),map,scenario),scenario,map);g.world.ai.enabled=false;g.handle({id:1,type:'chooseCountry',countryId:'sweden'});return g;}
describe('Årsboken',()=>{
 it('räknar rikets landskap, folk och plats bland de andra',()=>{const w=game().world,f=figures(w,'sweden'),own=Object.keys(w.ownership).filter((p)=>w.ownership[p]==='sweden');expect(f.lands).toBe(own.length);expect(f.people).toBe(own.reduce((n,p)=>n+(w.provinces[p]!.population??0),0));expect(f.rank).toBeGreaterThan(0);expect(f.rank).toBeLessThanOrEqual(f.realms);expect(f.realms).toBe(new Set(Object.values(w.ownership).filter(Boolean)).size);});
 it('tar bara med det som hände under året och bara det som rör riket',()=>{const g=game(),start=figures(g.world,'sweden');expect(g.handle({id:2,type:'declareWar',targetId:'novgorod',cause:'none',provinceId:null})).toBeNull();
  g.world.log.push({date:'1444-05-01',type:'accession',countryId:'sweden',rulerId:g.world.countries.sweden!.rulerId},{date:'1444-05-01',type:'accession',countryId:'france',rulerId:null},{date:'1443-05-01',type:'accession',countryId:'sweden',rulerId:null});
  const book=writeYear(g.world,'sweden',1444,start);expect(book.lines.map((l)=>l.kind)).toEqual(['war','ruler']);expect(book.lines[0]!.other).toBe('novgorod');expect(writeYear(g.world,'sweden',1445,start).lines).toEqual([]);});
 it('behåller krig och tronskiften när året har fler slag än som får plats',()=>{const g=game();expect(g.handle({id:2,type:'declareWar',targetId:'novgorod',cause:'none',provinceId:null})).toBeNull();for(let i=0;i<20;i++)g.world.military.reports.push({id:`r${i}`,kind:'army',location:'varend',started:'1444-03-01',ended:`1444-04-${String(i+1).padStart(2,'0')}`,attacker:'novgorod',defender:'sweden',winner:'sweden',days:3,attackerInitial:1000,defenderInitial:1000,attackerLoss:100,defenderLoss:50,river:false,strait:false,rounds:[]});const book=writeYear(g.world,'sweden',1444,null);expect(book.lines).toHaveLength(9);expect(book.lines.filter((l)=>l.kind==='war')).toHaveLength(1);expect(book.lines.at(-1)!.date).toBe('1444-04-20');});
});
