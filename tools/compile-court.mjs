// Bygger data/court.json ur textlistorna i tools/court. Kör: node tools/compile-court.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const at = (p) => new URL(`../${p}`, import.meta.url), rows = (f) => readFileSync(at(`tools/court/${f}.txt`), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.split('|').map((c) => c.trim()));
const base = JSON.parse(readFileSync(at('data/rulers.json'), 'utf8')), raw = JSON.parse(readFileSync(at('data/countries.json'), 'utf8')), countries = raw.countries ?? raw;
const slug = (s) => s.toLowerCase().replaceAll('ı', 'i').replaceAll('ł', 'l').replaceAll('đ', 'd').replaceAll('ø', 'o').replaceAll('ß', 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const note = 'Allmänt känd uppgift ur regentlängder. Inte kontrollerad mot en särskild källa.';
const people = new Map(), known = new Map(base.rulers.map((r) => [r.id, r]));
const GOV = { M: 'feudal-monarchy', R: 'merchant-republic', N: 'noble-republic', T: 'theocracy', H: 'tribal' }, SURE = { hög: 'hög', medel: 'medel', låg: 'låg' };
function person(sv, en, born, died, house, sure = 'medel', female = false) {
  if (sv.startsWith('=')) { const id = sv.slice(1); if (!known.has(id) && !people.has(id)) throw new Error(`Okänd person ${id}`); return id; }
  const id = slug(sv); if (known.has(id) || people.has(id)) throw new Error(`Dubbel person ${id}`);
  if (born && Number(born) > 1443) throw new Error(`${sv} är inte född ännu`);
  people.set(id, { id, name: { sv, en }, birthDate: null, birthYear: born ? Number(born) : null, dynasty: house || null, source: [], confidence: SURE[sure], notes: [note], ...(female ? { female: true } : {}) });
  if (died) lifespans[id] = died; return id;
}
const lifespans = {}; for (const [line] of rows('lifespans')) { const [id, died] = line.split(/\s+/); if (!known.has(id)) throw new Error(`Okänd härskare ${id}`); lifespans[id] = died; }
const realms = {}, governments = [], late = [];
for (const [id, gov, title, pool, sv, en, born, died, house, sure, sex] of rows('realms')) {
  if (!countries.some((c) => c.id === id)) throw new Error(`Okänt rike ${id}`); if (realms[id]) throw new Error(`Dubbelt rike ${id}`);
  realms[id] = { title, pool }; const old = base.governments.find((g) => g.countryId === id);
  if (gov === '-' ? !old : !!old?.government) throw new Error(`Styrelsesättet stämmer inte för ${id}`);
  if (sv?.startsWith('=')) { late.push([id, gov, sv]); continue; }
  const rulerId = sv ? person(sv, en, born, died, house, sure, sex === 'f') : null; if (old?.rulerId && rulerId) throw new Error(`${id} har redan en härskare`);
  if (gov !== '-' || rulerId) governments.push({ countryId: id, government: gov === '-' ? null : GOV[gov], rulerId });
}
for (const [id, gov, sv] of late) governments.push({ countryId: id, government: GOV[gov], rulerId: person(sv) });
const missing = countries.filter((c) => !realms[c.id]); if (missing.length) throw new Error(`Riken utan rad: ${missing.map((c) => c.id)}`);
const line = (f) => Object.fromEntries(rows(f).map(([id, ...r]) => { if (!realms[id]) throw new Error(`Okänt rike ${id}`); return [id, person(...r)]; }));
const heirs = line('heirs'), elected = line('elected');
const pools = {}; for (const [id, kind, list] of rows('names')) { const pool = pools[id] ??= { m: [], f: [], houses: [] }; const items = list.split(',').map((s) => s.trim()); if (kind === 'h') pool.houses = items; else pool[kind] = items.map((s) => { const [sv, en = sv] = s.split('/'); return { sv, en }; }); }
for (const [id, r] of Object.entries(realms)) if (!pools[r.pool]?.m.length || !pools[r.pool].houses.length) throw new Error(`Namnförråd saknas för ${id}`);
const numerals = Object.fromEntries(rows('numerals').map(([id, list]) => [id, Object.fromEntries(list.split(',').map((s) => { const i = s.trim().lastIndexOf(' '), name = s.trim().slice(0, i); if (![...pools[realms[id].pool].m, ...pools[realms[id].pool].f].some((n) => n.sv === name)) console.warn(`${id}: ${name} finns inte i namnförrådet`); return [name, Number(s.trim().slice(i + 1))]; }))]));
const five = 1826, DECREES = [
  { id: 'land-survey', track: 'administration', power: 200, days: five, effects: { tax: 0.08 } },
  { id: 'royal-justice', track: 'administration', power: 200, days: five, effects: { unrest: 0.05, administration: 0.06 } },
  { id: 'market-peace', track: 'diplomacy', power: 200, days: five, effects: { trade: 0.1, production: 0.04 } },
  { id: 'learned-guests', track: 'diplomacy', power: 200, days: five, effects: { research: 0.08 } },
  { id: 'great-muster', track: 'military', power: 200, days: five, effects: { manpower: 0.15 } },
  { id: 'war-drills', track: 'military', power: 200, days: five, effects: { combat: 0.04, movement: 0.06 } },
], unions = { 'kalmar-union': { senior: 'denmark' } };
writeFileSync(at('data/court.json'), `${JSON.stringify({ version: 1, people: [...people.values()], governments, childless: ['christopher-bavaria', 'filippo-maria-visconti', 'ladislaus-posthumous'], lifespans, realms, heirs, elected, unions, pools, numerals, decrees: DECREES }, null, 1)}\n`);
console.log(`${people.size} personer, ${governments.length} styrelser, ${Object.keys(realms).length} riken, ${Object.values(realms).length - base.governments.filter((g) => g.rulerId).length - governments.filter((g) => g.rulerId).length} riken får spelets egna namn`);
