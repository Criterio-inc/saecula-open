// Rasterlager för stilprovet: höjd, skuggning, land, ägarfärg och avståndsfält.
import type { Point, MultiPolygon } from '../sim/geometry';

export interface View { x0: number; y0: number; width: number; height: number }
export interface Grid { w: number; h: number; view: View; kmPerPixel: number }

type TileData = Uint8ClampedArray | null;
const tiles = new Map<string, TileData>();

async function loadTile(z: number, x: number, y: number): Promise<void> {
  const key = `${z}/${x}/${y}`;
  if (tiles.has(key)) return;
  tiles.set(key, null);
  const response = await fetch(`/tools/sources/terrain/${key}.png`);
  if (!response.ok) return;
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  tiles.set(key, ctx.getImageData(0, 0, 256, 256).data);
}

export async function loadTerrainTiles(): Promise<void> {
  const jobs: Promise<void>[] = [];
  for (let x = 32; x <= 39; x++) for (let y = 13; y <= 21; y++) jobs.push(loadTile(6, x, y));
  for (let x = 13; x <= 21; x++) for (let y = 6; y <= 14; y++) jobs.push(loadTile(5, x, y));
  await Promise.all(jobs);
}

function pixelElevation(z: number, px: number, py: number): number | null {
  const tx = Math.floor(px / 256), ty = Math.floor(py / 256);
  const data = tiles.get(`${z}/${tx}/${ty}`);
  if (!data) return null;
  const i = ((py - ty * 256) * 256 + (px - tx * 256)) * 4;
  return data[i]! * 256 + data[i + 1]! + data[i + 2]! / 256 - 32768;
}

function elevation(lon: number, lat: number): number {
  for (const z of [6, 5]) {
    const n = 256 * 2 ** z;
    const r = (lat * Math.PI) / 180;
    const fx = ((lon + 180) / 360) * n - 0.5;
    const fy = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n - 0.5;
    const x = Math.floor(fx), y = Math.floor(fy), dx = fx - x, dy = fy - y;
    const a = pixelElevation(z, x, y), b = pixelElevation(z, x + 1, y);
    const c = pixelElevation(z, x, y + 1), d = pixelElevation(z, x + 1, y + 1);
    if (a === null || b === null || c === null || d === null) continue;
    return (a * (1 - dx) + b * dx) * (1 - dy) + (c * (1 - dx) + d * dx) * dy;
  }
  return -50;
}

export function heightField(grid: Grid, toLonLat: (p: Point) => Point): Float32Array {
  const out = new Float32Array(grid.w * grid.h);
  for (let j = 0; j < grid.h; j++) {
    for (let i = 0; i < grid.w; i++) {
      const [lon, lat] = toLonLat([grid.view.x0 + (i + 0.5) * grid.kmPerPixel, grid.view.y0 + (j + 0.5) * grid.kmPerPixel]);
      out[j * grid.w + i] = elevation(lon, lat);
    }
  }
  return blur(out, grid.w, grid.h, Math.max(1, Math.round(1.6 / grid.kmPerPixel)));
}

/** Lådoskärpa i två led, tar bort trappsteg från uppförstorade höjdrutor. */
function blur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const xx = x + k; if (xx >= 0 && xx < w) { s += src[y * w + xx]!; n++; } }
    tmp[y * w + x] = s / n;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) { const yy = y + k; if (yy >= 0 && yy < h) { s += tmp[yy * w + x]!; n++; } }
    out[y * w + x] = s / n;
  }
  return out;
}

/** Lambert-skuggning från flera ljuskällor, 1 = fullt ljus på plan mark. */
export function hillshade(grid: Grid, height: Float32Array, exaggeration: number): Float32Array {
  const { w, h } = grid;
  const out = new Float32Array(w * h);
  const cell = grid.kmPerPixel * 1000;
  const lights = [[-0.62, -0.62, 0.48, 0.65], [-0.85, 0, 0.53, 0.2], [0, -0.85, 0.53, 0.15]] as const;
  const flat = lights.reduce((sum, [, , lz, weight]) => sum + lz * weight, 0);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const at = (x: number, y: number) => Math.max(0, height[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]!);
      const dzdx = ((at(i + 1, j) - at(i - 1, j)) / (2 * cell)) * exaggeration;
      const dzdy = ((at(i, j + 1) - at(i, j - 1)) / (2 * cell)) * exaggeration;
      const len = Math.hypot(dzdx, dzdy, 1);
      const nx = -dzdx / len, ny = -dzdy / len, nz = 1 / len;
      let shade = 0;
      for (const [lx, ly, lz, weight] of lights) shade += weight * Math.max(0, nx * lx + ny * ly + nz * lz);
      out[j * w + i] = shade / flat;
    }
  }
  return out;
}

export function toScreen(grid: Grid, p: Point): [number, number] {
  return [(p[0] - grid.view.x0) / grid.kmPerPixel, (p[1] - grid.view.y0) / grid.kmPerPixel];
}

export function geometryPath(grid: Grid, geometry: MultiPolygon): Path2D {
  const path = new Path2D();
  for (const polygon of geometry) for (const ring of polygon) {
    ring.forEach((p, k) => { const [x, y] = toScreen(grid, p); if (k === 0) path.moveTo(x, y); else path.lineTo(x, y); });
    path.closePath();
  }
  return path;
}

export function paint(grid: Grid, draw: (ctx: CanvasRenderingContext2D) => void): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = grid.w; canvas.height = grid.h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  draw(ctx);
  return ctx.getImageData(0, 0, grid.w, grid.h).data;
}

/** Avstånd i pixlar till närmaste fröpunkt (chamfer 3-4). */
export function distanceField(w: number, h: number, seed: (i: number) => boolean): Float32Array {
  const d = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) d[i] = seed(i) ? 0 : 1e9;
  const pass = (forward: boolean) => {
    const ys = forward ? [0, h, 1] : [h - 1, -1, -1];
    const xs = forward ? [0, w, 1] : [w - 1, -1, -1];
    const nb = forward ? [[-1, 0, 3], [0, -1, 3], [-1, -1, 4], [1, -1, 4]] : [[1, 0, 3], [0, 1, 3], [1, 1, 4], [-1, 1, 4]];
    for (let y = ys[0]!; y !== ys[1]; y += ys[2]!) for (let x = xs[0]!; x !== xs[1]; x += xs[2]!) {
      let best = d[y * w + x]!;
      for (const [dx, dy, cost] of nb) {
        const nx = x + dx!, ny = y + dy!;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const v = d[ny * w + nx]! + cost!;
        if (v < best) best = v;
      }
      d[y * w + x] = best;
    }
  };
  pass(true); pass(false);
  for (let i = 0; i < w * h; i++) d[i] = d[i]! / 3;
  return d;
}

/** Mjukt värdebrus för målad yta, deterministiskt. */
export function valueNoise(seed: number): (x: number, y: number) => number {
  const hash = (x: number, y: number) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const layer = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = smooth(x - xi), fy = smooth(y - yi);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  };
  return (x, y) => (layer(x, y) * 0.5 + layer(x * 2.1, y * 2.1) * 0.3 + layer(x * 4.3, y * 4.3) * 0.2);
}

export const hex = (color: string): [number, number, number] => {
  const v = parseInt(color.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};
export const mix = (a: number[], b: number[], t: number) => [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t];
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
