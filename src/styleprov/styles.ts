// De tre stilprovens rasterbilder. Varje stil får samma lager och målar dem på sitt sätt.
import { clamp01, distanceField, hex, mix, valueNoise, type Grid } from './terrain';

export interface Layers {
  grid: Grid;
  height: Float32Array;   // meter, negativt i havet
  shade: Float32Array;    // 1 = plan mark
  land: Uint8ClampedArray; // RGBA, alfa = land utan sjöar
  realm: Uint8ClampedArray; // RGBA, rikets färg
  lat: Float32Array;       // breddgrad per pixel
}

const smooth = (a: number, b: number, t: number) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };

function borderDistance(layers: Layers): Float32Array {
  const { w, h } = layers.grid, r = layers.realm, l = layers.land;
  const differs = (i: number, j: number) => Math.abs(r[i]! - r[j]!) + Math.abs(r[i + 1]! - r[j + 1]!) + Math.abs(r[i + 2]! - r[j + 2]!) > 40;
  const isLand = (i: number) => l[i * 4 + 3]! >= 128 && r[i * 4 + 3]! >= 128;
  return distanceField(w, h, (i) => {
    if (!isLand(i)) return false;
    const x = i % w;
    return (x + 1 < w && isLand(i + 1) && differs(i * 4, (i + 1) * 4)) || (i + w < w * h && isLand(i + w) && differs(i * 4, (i + w) * 4));
  });
}

function seaDistance(layers: Layers): Float32Array {
  const { w, h } = layers.grid;
  return distanceField(w, h, (i) => layers.land[i * 4 + 3]! >= 128);
}

/** A: målad atlas. Terräng i naturfärger, rikets färg som lasyr, djupt hav. */
export function paintAtlas(layers: Layers): ImageData {
  const { w, h } = layers.grid;
  const out = new ImageData(w, h);
  const noise = valueNoise(7);
  const seaDist = seaDistance(layers);
  const border = borderDistance(layers);
  const coastDist = distanceField(w, h, (i) => layers.land[i * 4 + 3]! < 128);
  const borderInk = hex('#221d18'), coastInk = hex('#16252d');
  const lowland = hex('#a7b27c'), meadow = hex('#c3bd88'), upland = hex('#b0976c'), rock = hex('#8c7a66'), snow = hex('#ece8df');
  const taiga = hex('#7f9268'), shallow = hex('#4a7a80'), deep = hex('#172e3c'), coast = hex('#79a39f');
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = (i / w) | 0;
    const n = noise(x / 90, y / 90);
    const landAlpha = layers.land[i * 4 + 3]! / 255;
    const e = layers.height[i]!;
    // Hav
    const depth = clamp01(-e / 220);
    let sea = mix(shallow, deep, Math.pow(depth, 0.55));
    sea = mix(sea, coast, Math.max(0, 1 - seaDist[i]! / 8) * 0.4);
    const ripple = noise(x / 18, y / 6);
    sea = sea.map((c) => c * (0.95 + ripple * 0.08));
    // Land
    const north = smooth(59, 64, layers.lat[i]!);
    let ground = mix(lowland, meadow, smooth(40, 220, e) * 0.8 + n * 0.25);
    ground = mix(ground, taiga, north * 0.75);
    ground = mix(ground, upland, smooth(250, 700, e));
    ground = mix(ground, rock, smooth(800, 1300, e));
    ground = mix(ground, snow, smooth(1350, 1750, e));
    const realm = [layers.realm[i * 4]!, layers.realm[i * 4 + 1]!, layers.realm[i * 4 + 2]!];
    const tint = layers.realm[i * 4 + 3]! / 255;
    let color = mix(ground, realm, 0.55 * tint);
    const shade = layers.shade[i]!;
    color = color.map((c) => c * (0.56 + 0.5 * shade) * (0.95 + n * 0.1));
    const bd = border[i]!;
    color = color.map((c) => c * (1 - (1 - smooth(0, 7, bd)) * 0.2));
    color = mix(color, borderInk, (1 - smooth(0.7, 2.1, bd)) * 0.85);
    color = color.map((c) => c * (1 + (1 - smooth(1.5, 6, coastDist[i]!)) * 0.12));
    color = mix(color, coastInk, (1 - smooth(0.5, 2.2, coastDist[i]!)) * 0.9);
    const final = mix(sea, color, landAlpha);
    const vignette = 1 - 0.22 * Math.pow(Math.hypot(x / w - 0.5, y / h - 0.5) * 1.4, 2.2);
    out.data.set([final[0]! * vignette, final[1]! * vignette, final[2]! * vignette, 255], i * 4);
  }
  return out;
}

/** B: antik karta. Pergament, sepiaskuggning, kustlinjer i havet och kolorerade gränsband. */
export function paintAntique(layers: Layers): ImageData {
  const { w, h } = layers.grid;
  const out = new ImageData(w, h);
  const noise = valueNoise(3), fibre = valueNoise(11);
  const seaDist = seaDistance(layers);
  const border = borderDistance(layers);
  const paper = hex('#eadbb8'), stain = hex('#cdb688'), ink = hex('#5b4126'), seaPaper = hex('#c9d0c0');
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = (i / w) | 0;
    const landAlpha = layers.land[i * 4 + 3]! / 255;
    const n = noise(x / 140, y / 140), f = fibre(x / 3, y / 9);
    const edge = Math.pow(Math.max(Math.abs(x / w - 0.5), Math.abs(y / h - 0.5)) * 2, 6);
    let base = mix(paper, stain, clamp01(n * 0.55 + edge * 0.6 - 0.12));
    base = base.map((c) => c * (0.97 + f * 0.05));
    // Hav: lätt tonat papper med kustlinjer som klingar av.
    let sea = mix(base, seaPaper, 0.72);
    const d = seaDist[i]!;
    const lineAt = (spacing: number, count: number) => {
      const k = d / spacing;
      if (k > count) return 0;
      const frac = Math.abs(k - Math.round(k)) * spacing;
      return Math.max(0, 1 - frac / 0.75) * (1 - k / (count + 1));
    };
    sea = mix(sea, ink, Math.min(0.6, lineAt(5, 7) * 0.42 + Math.max(0, 1 - d / 2.2) * 0.6));
    // Land: papper med sepiaskugga och gränsband.
    const shade = layers.shade[i]!;
    let ground = base.map((c) => c * (0.74 + 0.26 * Math.min(1.15, shade)));
    const realm = [layers.realm[i * 4]!, layers.realm[i * 4 + 1]!, layers.realm[i * 4 + 2]!];
    const band = Math.pow(clamp01(1 - border[i]! / 12), 1.3) * 0.5 + 0.32;
    // Lasyr som akvarell: rikets färg multipliceras med papperet, så att kulören behålls i stället för att bli grå.
    const lum = (ground[0]! * 0.3 + ground[1]! * 0.59 + ground[2]! * 0.11) / 214;
    const glaze = realm.map((c) => Math.min(255, (c * 0.82 + 34) * lum));
    ground = mix(ground, glaze, band * (layers.realm[i * 4 + 3]! / 255));
    const dash = (Math.floor((x + y) / 7) % 3) !== 2 ? 1 : 0.15;
    ground = mix(ground, ink, (1 - smooth(0.5, 1.7, border[i]!)) * 0.75 * dash);
    const final = mix(sea, ground, landAlpha);
    out.data.set([final[0]!, final[1]!, final[2]!, 255], i * 4);
  }
  return out;
}

/** C: ren och modern. Plana färger, svag terräng, lugnt hav. */
export function paintClean(layers: Layers): ImageData {
  const { w, h } = layers.grid;
  const out = new ImageData(w, h);
  const seaDist = seaDistance(layers);
  const border = borderDistance(layers);
  const line = hex('#2f3b42');
  const sea0 = hex('#bcd3df'), sea1 = hex('#9fbccd'), white = [255, 255, 255];
  for (let i = 0; i < w * h; i++) {
    const landAlpha = layers.land[i * 4 + 3]! / 255;
    const e = layers.height[i]!;
    let sea = mix(sea0, sea1, clamp01(-e / 150));
    sea = mix(sea, white, Math.max(0, 1 - seaDist[i]! / 5) * 0.35);
    const realm = [layers.realm[i * 4]!, layers.realm[i * 4 + 1]!, layers.realm[i * 4 + 2]!];
    const owned = layers.realm[i * 4 + 3]! >= 128;
    let ground = owned ? mix(realm, white, 0.28) : hex('#d9d3c6');
    ground = ground.map((c) => c * (0.88 + 0.12 * Math.min(1.2, layers.shade[i]!)));
    ground = mix(ground, line, (1 - smooth(0.6, 2, border[i]!)) * 0.5);
    const final = mix(sea, ground, landAlpha);
    out.data.set([final[0]!, final[1]!, final[2]!, 255], i * 4);
  }
  return out;
}

/** Korta streck nedför sluttningarna, som gravyrens bergsskraffering. */
export function hachures(layers: Layers, ctx: CanvasRenderingContext2D, color: string): void {
  const { w, h } = layers.grid;
  const at = (x: number, y: number) => Math.max(0, layers.height[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]!);
  const noise = valueNoise(5);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  const step = 5;
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    const jx = x + (noise(x, y * 1.7) - 0.5) * step, jy = y + (noise(x * 1.3, y) - 0.5) * step;
    const ix = Math.round(jx), iy = Math.round(jy);
    if (layers.land[(iy * w + ix) * 4 + 3]! < 128) continue;
    const gx = (at(ix + 2, iy) - at(ix - 2, iy)) / 4, gy = (at(ix, iy + 2) - at(ix, iy - 2)) / 4;
    const g = Math.hypot(gx, gy);
    const e = at(ix, iy);
    if (g < 9 || e < 250) continue;
    const len = Math.min(6, 2 + g / 10);
    const ux = -gx / g, uy = -gy / g;
    const lit = (-ux * -0.7 + -uy * -0.7) > 0;
    ctx.globalAlpha = Math.min(0.75, 0.25 + g / 60) * (lit ? 0.55 : 1);
    ctx.lineWidth = lit ? 0.7 : 1.1;
    ctx.beginPath();
    ctx.moveTo(jx, jy);
    ctx.lineTo(jx + ux * len, jy + uy * len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
