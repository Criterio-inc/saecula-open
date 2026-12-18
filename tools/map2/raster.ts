// Rasterverktyg för kartgeneratorn: rutnät, fyllning av polygoner, linjer, avstånd och PNG-utskrift.
import { deflateSync } from 'node:zlib';
import type { Point, MultiPolygon } from '../../src/sim/geometry';

export interface Grid { x0: number; y0: number; cell: number; w: number; h: number }

export const toPixel = (g: Grid, [x, y]: Point): Point => [(x - g.x0) / g.cell, (y - g.y0) / g.cell];
export const toKm = (g: Grid, px: number, py: number): Point => [g.x0 + px * g.cell, g.y0 + py * g.cell];

/** Jämn–udda scanline-fyllning av alla ringar i en multipolygon (redan i km). */
export function fillPolygons(g: Grid, geometry: MultiPolygon, target: Uint8Array | Int32Array, value: number): void {
  const rows: number[][] = Array.from({ length: g.h }, () => []);
  for (const polygon of geometry) for (const ring of polygon) {
    for (let k = 0; k < ring.length - 1; k++) {
      const [ax, ay] = toPixel(g, ring[k]!), [bx, by] = toPixel(g, ring[k + 1]!);
      if (ay === by) continue;
      const top = Math.min(ay, by), bottom = Math.max(ay, by);
      const r0 = Math.max(0, Math.ceil(top - 0.5)), r1 = Math.min(g.h - 1, Math.floor(bottom - 0.5));
      for (let r = r0; r <= r1; r++) {
        const yc = r + 0.5;
        if (yc < top || yc >= bottom) continue;
        rows[r]!.push(ax + ((yc - ay) / (by - ay)) * (bx - ax));
      }
    }
  }
  for (let r = 0; r < g.h; r++) {
    const xs = rows[r]!.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil(xs[k]! - 0.5)), c1 = Math.min(g.w - 1, Math.floor(xs[k + 1]! - 0.5));
      for (let c = c0; c <= c1; c++) target[r * g.w + c] = value;
    }
  }
}

/** Ritar en polylinje med given bredd i pixlar och skriver maxvärdet. */
export function drawLine(g: Grid, points: Point[], target: Float32Array, value: number, width = 1.5): void {
  for (let k = 0; k < points.length - 1; k++) {
    const [ax, ay] = toPixel(g, points[k]!), [bx, by] = toPixel(g, points[k + 1]!);
    const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) + 1;
    for (let s = 0; s <= steps; s++) {
      const x = ax + ((bx - ax) * s) / steps, y = ay + ((by - ay) * s) / steps;
      const r = width / 2;
      for (let yy = Math.floor(y - r); yy <= Math.ceil(y + r); yy++) for (let xx = Math.floor(x - r); xx <= Math.ceil(x + r); xx++) {
        if (xx < 0 || yy < 0 || xx >= g.w || yy >= g.h || Math.hypot(xx + 0.5 - x, yy + 0.5 - y) > r + 0.2) continue;
        const i = yy * g.w + xx;
        if (target[i]! < value) target[i] = value;
      }
    }
  }
}

/** Binär min-heap över (prioritet, index) för Dijkstra, i typade arrayer för stora raster. */
export class Heap {
  private keys = new Float64Array(1 << 16);
  private values = new Int32Array(1 << 16);
  size = 0;
  push(key: number, value: number): void {
    if (this.size === this.keys.length) {
      const k = new Float64Array(this.keys.length * 2); k.set(this.keys); this.keys = k;
      const v = new Int32Array(this.values.length * 2); v.set(this.values); this.values = v;
    }
    const k = this.keys, v = this.values;
    let i = this.size++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p]! <= key) break;
      k[i] = k[p]!; v[i] = v[p]!; i = p;
    }
    k[i] = key; v[i] = value;
  }
  pop(): [number, number] {
    const k = this.keys, v = this.values;
    const topKey = k[0]!, topValue = v[0]!;
    const n = --this.size;
    const lastKey = k[n]!, lastValue = v[n]!;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      let m = i, mk = lastKey;
      if (l < n && k[l]! < mk) { m = l; mk = k[l]!; }
      if (r < n && k[r]! < mk) { m = r; mk = k[r]!; }
      if (m === i) break;
      k[i] = k[m]!; v[i] = v[m]!; i = m;
    }
    k[i] = lastKey; v[i] = lastValue;
    return [topKey, topValue];
  }
}

/** Skriver en RGB-bild som PNG, för granskningsbilder. */
export function encodePng(w: number, h: number, rgb: Uint8Array): Buffer {
  const raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, body: Buffer) => {
    const head = Buffer.alloc(8); head.writeUInt32BE(body.length, 0); head.write(type, 4, 'ascii');
    const tail = Buffer.alloc(4); tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), body])), 0);
    return Buffer.concat([head, body, tail]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
