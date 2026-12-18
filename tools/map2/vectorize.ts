// Gör om en etikettraster till polygoner med delade gränser: varje gränsbit mellan två områden förenklas en
// gång och används av båda sidorna, så att grannprovinser aldrig får glipor eller överlapp.
import type { Point, MultiPolygon, Ring } from '../../src/sim/geometry';
import { toKm, type Grid } from './raster';

type Corner = number; // index (w + 1) * y + x

export function vectorize(grid: Grid, label: Int32Array, labels: number, tolerance = 0.8): MultiPolygon[] {
  const { w, h } = grid;
  const W = w + 1;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : label[y * w + x]!);

  // Riktade kanter med området till vänster. out.get(label) => Map<från-hörn, till-hörn[]>
  const out = new Map<number, Map<Corner, Corner[]>>();
  const add = (a: number, from: Corner, to: Corner) => {
    if (a < 0) return;
    let m = out.get(a);
    if (!m) { m = new Map(); out.set(a, m); }
    const list = m.get(from);
    if (list) list.push(to); else m.set(from, [to]);
  };
  for (let y = 0; y <= h; y++) for (let x = 0; x < w; x++) {
    const above = at(x, y - 1), below = at(x, y);
    if (above === below) continue;
    add(above, y * W + x, y * W + x + 1);       // österut, ovanför till vänster
    add(below, y * W + x + 1, y * W + x);       // västerut, nedanför till vänster
  }
  for (let y = 0; y < h; y++) for (let x = 0; x <= w; x++) {
    const left = at(x - 1, y), right = at(x, y);
    if (left === right) continue;
    add(right, y * W + x, (y + 1) * W + x);     // söderut, höger pixel till vänster
    add(left, (y + 1) * W + x, y * W + x);      // norrut, vänster pixel till vänster
  }

  // Hörn där minst tre olika områden möts är brytpunkter för gränsbitar.
  const junction = (c: Corner) => {
    const x = c % W, y = (c / W) | 0;
    return new Set([at(x - 1, y - 1), at(x, y - 1), at(x - 1, y), at(x, y)]).size >= 3;
  };
  // Grannen till höger om en riktad kant.
  const rightOf = (from: Corner, to: Corner) => {
    const fx = from % W, fy = (from / W) | 0, tx = to % W, ty = (to / W) | 0;
    if (ty === fy) return tx > fx ? at(fx, fy) : at(tx, fy - 1);
    return ty > fy ? at(fx - 1, fy) : at(fx, ty);
  };

  const cache = new Map<string, Point[]>();
  const simplifyChain = (chain: Corner[]): Point[] => {
    const key = (s: Corner[]) => s.length + ':' + s[0] + ':' + s[1] + ':' + s[s.length - 1];
    const forward = key(chain), reversed = key([...chain].reverse());
    const hit = cache.get(forward);
    if (hit) return hit;
    const back = cache.get(reversed);
    if (back) return [...back].reverse();
    const pts = chain.map((c) => [c % W, (c / W) | 0] as Point);
    const simple = douglasPeucker(pts, tolerance);
    cache.set(forward, simple);
    return simple;
  };

  const result: MultiPolygon[] = Array.from({ length: labels }, () => []);
  for (const [a, edges] of out) {
    const rings: Ring[] = [];
    const remaining = (from: Corner) => edges.get(from) ?? [];
    for (const start of [...edges.keys()]) {
      while (remaining(start).length) {
        const ring: Corner[] = [start];
        let prev = start, cur = remaining(start).shift()!;
        while (cur !== start) {
          ring.push(cur);
          const options = remaining(cur);
          let pick = 0;
          if (options.length > 1) {
            // Vid diagonalt möte: sväng vänster så att området hålls 4-sammanhängande.
            const dx = (cur % W) - (prev % W), dy = ((cur / W) | 0) - ((prev / W) | 0);
            const score = (to: Corner) => {
              const ex = (to % W) - (cur % W), ey = ((to / W) | 0) - ((cur / W) | 0);
              const crossZ = dx * ey - dy * ex; // < 0 = vänster på skärmen (y nedåt)
              return crossZ < 0 ? 0 : crossZ === 0 ? 1 : 2;
            };
            pick = options.map((to, k) => [score(to), k] as const).sort((p, q) => p[0] - q[0])[0]![1];
          }
          prev = cur;
          cur = options.splice(pick, 1)[0]!;
        }
        // Dela ringen i gränsbitar vid brytpunkter och där grannen byts.
        const n = ring.length;
        const neighbour = ring.map((c, k) => rightOf(c, ring[(k + 1) % n]!));
        const breaks: number[] = [];
        for (let k = 0; k < n; k++) if (junction(ring[k]!) || neighbour[k] !== neighbour[(k - 1 + n) % n]) breaks.push(k);
        let points: Point[] = [];
        if (!breaks.length) {
          // Sluten ring utan brytpunkter: kanonisk start i lägsta hörnet.
          let low = 0;
          for (let k = 1; k < n; k++) if (ring[k]! < ring[low]!) low = k;
          const chain = [...ring.slice(low), ...ring.slice(0, low), ring[low]!];
          points = simplifyChain(chain).slice(0, -1);
        } else {
          for (let b = 0; b < breaks.length; b++) {
            const from = breaks[b]!, to = breaks[(b + 1) % breaks.length]!;
            const chain: Corner[] = [];
            for (let k = from; ; k = (k + 1) % n) { chain.push(ring[k]!); if (k === to && chain.length > 1) break; if (breaks.length === 1 && chain.length > n) break; }
            if (breaks.length === 1) chain.push(ring[from]!);
            points.push(...simplifyChain(chain).slice(0, -1));
          }
        }
        if (points.length >= 3) rings.push([...points.map(([x, y]) => toKm(grid, x, y)), toKm(grid, points[0]![0], points[0]![1])]);
      }
    }
    result[a] = assemble(rings);
  }
  return result;
}

function douglasPeucker(points: Point[], tolerance: number): Point[] {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = 1; keep[points.length - 1] = 1;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = points[a]!, [bx, by] = points[b]!;
    const len = Math.hypot(bx - ax, by - ay);
    let best = -1, index = -1;
    for (let k = a + 1; k < b; k++) {
      const [px, py] = points[k]!;
      const d = len === 0 ? Math.hypot(px - ax, py - ay) : Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len;
      if (d > best) { best = d; index = k; }
    }
    if (best > tolerance) { keep[index] = 1; stack.push([a, index], [index, b]); }
  }
  return points.filter((_, k) => keep[k]);
}

function signedArea(ring: Ring): number {
  let s = 0;
  for (let k = 0; k < ring.length - 1; k++) s += ring[k]![0] * ring[k + 1]![1] - ring[k + 1]![0] * ring[k]![1];
  return s / 2;
}

function inside([x, y]: Point, ring: Ring): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Sorterar ringar till yttre gränser med hål. Med området till vänster och y nedåt blir yttre ringar negativa. */
function assemble(rings: Ring[]): MultiPolygon {
  const outer = rings.filter((r) => signedArea(r) < 0).sort((a, b) => signedArea(a) - signedArea(b));
  const holes = rings.filter((r) => signedArea(r) > 0);
  const polygons: Ring[][] = outer.map((r) => [r]);
  for (const hole of holes) {
    const host = polygons.filter((p) => inside(hole[0]!, p[0]!)).sort((a, b) => signedArea(b[0]!) - signedArea(a[0]!))[0];
    if (host) host.push(hole);
  }
  return polygons;
}
