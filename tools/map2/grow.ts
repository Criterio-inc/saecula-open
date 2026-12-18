// Låter provinser och havszoner växa ut från sina orter. Terräng, floder och öken gör marken dyrare att passera,
// så gränserna hamnar naturligt på bergskammar, längs floder och i ödemarker.
import { Heap, type Grid } from './raster';

export interface GrowInput {
  grid: Grid;
  passable: Uint8Array;        // 1 där tillväxt får ske
  stepCost: Float32Array;      // multiplikator per pixel (1 = slätt)
  crossing?: Float32Array;     // engångskostnad i km när man går in i pixeln (floder)
  seeds: { pixel: number; label: number }[];
  maxCost: number;             // km; längre bort blir obygd
  reach?: Float32Array;        // multiplikator på maxCost per pixel, ger oregelbundna kanter mot obygden
}

const NEIGHBOURS: [number, number, number][] = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

export function grow({ grid, passable, stepCost, crossing, seeds, maxCost, reach }: GrowInput): { label: Int32Array; cost: Float64Array } {
  const { w, h, cell } = grid;
  const label = new Int32Array(w * h).fill(-1);
  // Float64: med Float32 avrundas kostnaden uppåt och samma pixel uppdateras i oändlighet.
  const cost = new Float64Array(w * h).fill(Infinity);
  const heap = new Heap();
  for (const s of seeds) {
    if (!passable[s.pixel]) continue;
    cost[s.pixel] = 0; label[s.pixel] = s.label; heap.push(0, s.pixel);
  }
  while (heap.size) {
    const [c, i] = heap.pop();
    if (c > cost[i]!) continue;
    const x = i % w, y = (i / w) | 0;
    for (const [dx, dy, len] of NEIGHBOURS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      if (!passable[j]) continue;
      // Diagonala steg får inte smita mellan två ofarbara pixlar (t.ex. över ett smalt sund).
      if (dx && dy && !passable[y * w + nx] && !passable[ny * w + x]) continue;
      const next = c + len * cell * (stepCost[i]! + stepCost[j]!) / 2 + (crossing ? crossing[j]! : 0);
      if (next < cost[j]! && next <= maxCost * (reach ? reach[j]! : 1)) { cost[j] = next; label[j] = label[i]!; heap.push(next, j); }
    }
  }
  return { label, cost };
}

/** Breder ut befintliga etiketter några pixlar in i omärkta områden (t.ex. kustremsan i havet). */
export function dilate(grid: Grid, label: Int32Array, into: Uint8Array, steps: number): void {
  const { w, h } = grid;
  for (let s = 0; s < steps; s++) {
    const next = label.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (label[i] !== -1 || !into[i]) continue;
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const v = label[ny * w + nx]!;
        if (v >= 0) { next[i] = v; break; }
      }
    }
    label.set(next);
  }
}
