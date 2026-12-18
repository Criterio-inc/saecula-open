// Grannar, sund och terrängklass ur provinsrastret.
import type { Grid } from './raster';

/** Antal delade pixelkanter mellan varje par av områden. */
export function neighbours(g: Grid, label: Int32Array): Map<number, Map<number, number>> {
  const out = new Map<number, Map<number, number>>();
  const bump = (a: number, b: number) => {
    let m = out.get(a);
    if (!m) { m = new Map(); out.set(a, m); }
    m.set(b, (m.get(b) ?? 0) + 1);
  };
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const a = label[y * g.w + x]!;
    if (a < 0) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (nx >= g.w || ny >= g.h) continue;
      const b = label[ny * g.w + nx]!;
      if (b < 0 || b === a) continue;
      bump(a, b); bump(b, a);
    }
  }
  return out;
}

/** Sundkandidater: provinser som ligger högst maxPixels isär över öppet hav (inte insjöar) utan att gränsa. */
export function crossings(g: Grid, label: Int32Array, land: Uint8Array, sea: Uint8Array, landCount: number, maxPixels: number): [number, number, number][] {
  const best = new Map<string, number>();
  const directions = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]] as const;
  const touching = neighbours(g, label);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const i = y * g.w + x, a = label[i]!;
    if (a < 0 || a >= landCount || !land[i]) continue;
    for (const [dx, dy] of directions) {
      const nx0 = x + dx, ny0 = y + dy;
      if (nx0 < 0 || ny0 < 0 || nx0 >= g.w || ny0 >= g.h || !sea[ny0 * g.w + nx0]) continue;
      for (let s = 2; s <= maxPixels; s++) {
        const nx = x + dx * s, ny = y + dy * s;
        if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h) break;
        const j = ny * g.w + nx;
        if (!land[j]) { if (sea[j]) continue; break; }
        const b = label[j]!;
        if (b >= 0 && b < landCount && b !== a && !(touching.get(a)?.get(b))) {
          const d = s * Math.hypot(dx, dy) * g.cell, key = a < b ? `${a}:${b}` : `${b}:${a}`;
          if (d < (best.get(key) ?? Infinity)) best.set(key, d);
        }
        break;
      }
    }
  }
  return [...best].map(([key, d]) => { const [a, b] = key.split(':').map(Number); return [a!, b!, d] as [number, number, number]; });
}

/** Behåller sund där landvägen mellan provinserna är lång (minst minHops steg), som Gibraltar och Öresund. */
export function longWayRound(pairs: [number, number, number][], adjacency: Map<number, Map<number, number>>, landCount: number, minHops: number): [number, number, number][] {
  const hops = (a: number, b: number) => {
    const seen = new Map<number, number>([[a, 0]]);
    let frontier = [a];
    for (let d = 1; d < minHops && frontier.length; d++) {
      const next: number[] = [];
      for (const n of frontier) for (const [m, c] of adjacency.get(n) ?? []) {
        if (m >= landCount || c < 2 || seen.has(m)) continue;
        if (m === b) return d;
        seen.set(m, d); next.push(m);
      }
      frontier = next;
    }
    return Infinity;
  };
  return pairs.filter(([a, b]) => hops(a, b) >= minHops);
}

export interface ProvinceStats { pixels: number; terrain: 'plains' | 'mountains' | 'forest' | 'desert'; climate: 'temperate' | 'cold' | 'arid'; meanHeight: number }

/** Grov terrängklass ur medelhöjd, lutning, ökenandel och breddgrad. Öppen spelmodell, inget historiskt påstående. */
export function classify(g: Grid, label: Int32Array, count: number, layers: { height: Float32Array; slope: Float32Array; desert: Uint8Array; latitude: Float32Array }): ProvinceStats[] {
  const sum = Array.from({ length: count }, () => ({ n: 0, h: 0, s: 0, d: 0, lat: 0 }));
  for (let i = 0; i < g.w * g.h; i++) {
    const a = label[i]!;
    if (a < 0 || a >= count) continue;
    const t = sum[a]!;
    t.n++; t.h += Math.max(0, layers.height[i]!); t.s += layers.slope[i]!; t.d += layers.desert[i]!; t.lat += layers.latitude[i]!;
  }
  return sum.map(({ n, h, s, d, lat }) => {
    const k = Math.max(1, n), meanHeight = h / k, meanSlope = s / k, desertShare = d / k, meanLat = lat / k;
    const terrain = desertShare > 0.4 ? 'desert' : meanSlope > 38 || meanHeight > 1150 ? 'mountains' : meanLat > 56 ? 'forest' : 'plains';
    const climate = terrain === 'desert' || (meanLat < 33 && meanHeight < 1500) ? 'arid' : meanLat > 58 || meanHeight > 1600 ? 'cold' : 'temperate';
    return { pixels: n, terrain, climate, meanHeight: Math.round(meanHeight) };
  });
}
