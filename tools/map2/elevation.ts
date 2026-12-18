// Läser Terrarium-höjdrutor (PNG, RGB 8 bit) utan externa paket och ger höjd i meter för en ort.
import { readFileSync, existsSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const dir = fileURLToPath(new URL('../sources/terrain/', import.meta.url));

/** Minimal PNG-avkodare för icke-interlacade RGB/RGBA-bilder med 8 bitar per kanal. */
export function decodePng(buffer: Buffer): { width: number; height: number; channels: number; data: Uint8Array } {
  let offset = 8, width = 0, height = 0, channels = 0;
  const idat: Buffer[] = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const body = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4);
      const depth = body[8], color = body[9], interlace = body[12];
      if (depth !== 8 || interlace !== 0 || (color !== 2 && color !== 6)) throw new Error(`PNG-format stöds inte (${depth}/${color}/${interlace})`);
      channels = color === 2 ? 3 : 4;
    } else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') break;
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const data = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]!;
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? data[y * stride + x - channels]! : 0;
      const b = y > 0 ? data[(y - 1) * stride + x]! : 0;
      const c = x >= channels && y > 0 ? data[(y - 1) * stride + x - channels]! : 0;
      let v = line[x]!;
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      data[y * stride + x] = v & 255;
    }
  }
  return { width, height, channels, data };
}

const tiles = new Map<string, Float32Array | null>();
function tile(z: number, x: number, y: number): Float32Array | null {
  const key = `${z}/${x}/${y}`;
  if (tiles.has(key)) return tiles.get(key)!;
  const path = join(dir, `${key}.png`);
  let out: Float32Array | null = null;
  if (existsSync(path)) {
    const png = decodePng(readFileSync(path));
    out = new Float32Array(256 * 256);
    for (let i = 0; i < 256 * 256; i++) {
      const j = i * png.channels;
      out[i] = png.data[j]! * 256 + png.data[j + 1]! + png.data[j + 2]! / 256 - 32768;
    }
  }
  tiles.set(key, out);
  return out;
}

/** Höjd i meter (negativ i havet) med bilinjär interpolering i zoomnivå 5. */
export function elevation(lon: number, lat: number, z = 5): number {
  const n = 256 * 2 ** z;
  const r = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  const fx = ((lon + 180) / 360) * n - 0.5;
  const fy = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n - 0.5;
  const x = Math.floor(fx), y = Math.floor(fy), dx = fx - x, dy = fy - y;
  const at = (px: number, py: number) => {
    const t = tile(z, Math.floor(px / 256), Math.floor(py / 256));
    return t ? t[(py & 255) * 256 + (px & 255)]! : -100;
  };
  return (at(x, y) * (1 - dx) + at(x + 1, y) * dx) * (1 - dy) + (at(x, y + 1) * (1 - dx) + at(x + 1, y + 1) * dx) * dy;
}
