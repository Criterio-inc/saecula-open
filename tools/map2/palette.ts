// Riksfärger som håller på pergament: kända riken får igenkännbara färger, övriga väljs så att grannar skiljer sig.
// Kör efter generate.ts: node --import tsx tools/map2/palette.ts  →  data/map2/palette.json
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const atlas = JSON.parse(readFileSync(join(root, 'data/map2/atlas.json'), 'utf8')) as {
  provinces: { id: string; owner: string; neighbors: string[] }[];
  crossings: { from: string; to: string }[];
};

// Igenkännbara färger för de största och mest kända rikena, valda så att grannar ändå skiljer sig.
const fixed: Record<string, string> = {
  sweden: '#3c6db8', denmark: '#b8383d', norway: '#c9713c', england: '#a8323a', scotland: '#5a5f9e', france: '#2d58a6',
  burgundy: '#7a3d6e', castile: '#d2a23a', aragon: '#d9792e', portugal: '#3f8a52', navarre: '#8b5aa0', granada: '#6a4f9a',
  'teutonic-order': '#5e6371', 'livonian-order': '#7b9160', poland: '#c4566f', lithuania: '#a3ac3c', muscovy: '#2f7353',
  novgorod: '#9c8a48', ottomans: '#5f8f3f', byzantium: '#8c3f90', hungary: '#9a6a3c', bohemia: '#c2a83c', austria: '#c9b48c',
  venice: '#3f8f88', 'papal-states': '#d8bf5c', naples: '#6b8fc4', mamluks: '#c9a050', timurids: '#4f9da3',
  'qara-qoyunlu': '#6c6aa6', 'aq-qoyunlu': '#b59a72', hafsids: '#c27d5a', marinids: '#8c6c9e', zayyanids: '#5a9a8a',
  'golden-horde': '#c49a6c', kazan: '#8a5a8c', brandenburg: '#4d82a6', genoa: '#c95b6b', florence: '#9a4fa0',
  wallachia: '#6a8fb0', georgia: '#c45a8a', karaman: '#5a8fb8', 'schleswig-holstein': '#6c94c4',
};

// Pigmentpalett: mättade men mjuka toner som syns i tunn lasyr på pergament.
const pigments = [
  '#3c6db8', '#b8383d', '#c9713c', '#3f8a52', '#7a3d6e', '#d2a23a', '#5e6371', '#7b9160', '#c4566f', '#a3ac3c', '#2f7353', '#b9843e',
  '#5f8f3f', '#8c3f90', '#9a6a3c', '#c2a83c', '#3f8f88', '#b8565a', '#6b8fc4', '#c9a050', '#4f9da3', '#6c6aa6', '#b59a72', '#c27d5a',
  '#8c6c9e', '#5a9a8a', '#c49a6c', '#8a5a8c', '#b9a24c', '#5b6b80', '#c95b6b', '#9a4fa0', '#a33c4c', '#6a8fb0', '#d0905a', '#c45a8a',
  '#5a8fb8', '#6c94c4', '#4f7a3a', '#a05a3a', '#7a8a9a', '#c4a070', '#5a7a9a', '#9a8a3a', '#7a5a4a', '#4a8a6a', '#b06a8a', '#8a9a5a',
];

const rgb = (hex: string) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255);
function lab(hex: string): [number, number, number] {
  const lin = rgb(hex).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const [r, g, b] = lin as [number, number, number];
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const distance = (a: string, b: string) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

// Grannskap mellan riken (landgränser och sund), med antal delade provinsgränser som vikt.
const owner = new Map(atlas.provinces.map((p) => [p.id, p.owner]));
const near = new Map<string, Map<string, number>>();
const link = (a: string, b: string, weight: number) => {
  if (a === b) return;
  for (const [x, y] of [[a, b], [b, a]] as const) {
    const m = near.get(x) ?? new Map<string, number>();
    m.set(y, (m.get(y) ?? 0) + weight);
    near.set(x, m);
  }
};
for (const p of atlas.provinces) for (const n of p.neighbors) link(p.owner, owner.get(n)!, 1);
for (const c of atlas.crossings) link(owner.get(c.from)!, owner.get(c.to)!, 0.5);

const size = new Map<string, number>();
for (const p of atlas.provinces) size.set(p.owner, (size.get(p.owner) ?? 0) + 1);
const realms = [...size.keys()].sort((a, b) => size.get(b)! - size.get(a)! || a.localeCompare(b));

const color = new Map<string, string>(Object.entries(fixed).filter(([id]) => size.has(id)));
for (const realm of realms) {
  if (color.has(realm)) continue;
  const neighbours = near.get(realm) ?? new Map<string, number>();
  // Grannars grannar räknas svagt, så att små riken i lapptäcken (Tyskland, Italien) inte får samma färg som nästa granne.
  const second = new Map<string, number>();
  for (const n of neighbours.keys()) for (const [m] of near.get(n) ?? []) if (m !== realm && !neighbours.has(m)) second.set(m, 0.3);
  let best = pigments[0]!, bestScore = -Infinity;
  for (const candidate of pigments) {
    let score = Infinity;
    for (const [n, weight] of [...neighbours, ...second]) {
      const c = color.get(n);
      if (c) score = Math.min(score, distance(candidate, c) / Math.min(1.5, 0.6 + weight * 0.2));
    }
    if (score === Infinity) score = 100;
    if (score > bestScore) { bestScore = score; best = candidate; }
  }
  color.set(realm, best);
}

let worst = Infinity, pair = '';
for (const [a, m] of near) for (const [b] of m) {
  const d = distance(color.get(a)!, color.get(b)!);
  if (d < worst) { worst = d; pair = `${a}/${b}`; }
}
writeFileSync(join(root, 'data/map2/palette.json'), JSON.stringify(Object.fromEntries([...color].sort()), null, 1) + '\n');
console.log(`${color.size} riksfärger; minsta färgavstånd mellan grannar ${worst.toFixed(1)} (${pair})`);
