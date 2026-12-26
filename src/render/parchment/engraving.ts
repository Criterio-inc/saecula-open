// Kopparsticket på kartbordet: berg, skog, städer, skepp och kompassros ritade i kod, inga bildfiler.
// Alla symboler ritas en gång till en gemensam textur, så att tusentals av dem blir ett enda ritanrop.
import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import type { AtlasMap } from '../../data/mapSchema';
import type { ParchmentAssets } from './assets';

const INK = '#4a3119', CELL = 192;
type Draw = (c: CanvasRenderingContext2D, r: () => number) => void;
function seeded(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Ett berg som gravören gjorde det: ljus vänstersida, streckad skugga åt höger, öppen fot. */
const mountain = (tall: number, twin: boolean): Draw => (c, r) => {
  const base = 150, peak = (px: number, h: number, w: number) => {
    const left: [number, number][] = [], right: [number, number][] = [], n = 7;
    for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? (r() - 0.5) * 7 : 0; left.push([px - w * (1 - t) ** 1.25 + j, base - h * t]); right.push([px + w * t ** 0.8 + j, base - h * (1 - t)]); }
    c.beginPath(); c.moveTo(...left[0]!); for (const p of left) c.lineTo(...p); for (const p of right) c.lineTo(...p); c.closePath();
    const g = c.createLinearGradient(px - w, 0, px + w, 0); g.addColorStop(0, 'rgba(250,240,214,.62)'); g.addColorStop(0.48, 'rgba(242,228,196,.55)'); g.addColorStop(0.54, 'rgba(120,88,52,.34)'); g.addColorStop(1, 'rgba(120,88,52,.10)');
    c.fillStyle = g; c.fill();
    c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.moveTo(...left[0]!); for (const p of left) c.lineTo(...p); for (const p of right) c.lineTo(...p); c.stroke();
    c.lineWidth = 1.5; c.globalAlpha = 0.85;
    for (let i = 0; i < 9; i++) { const t = 0.05 + i / 10, sx = px + w * t ** 0.8 * 0.92, sy = base - h * (1 - t) + 2, len = (base - sy) * (0.38 + r() * 0.3); c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx - 3, sy + len * 0.5, sx - 7 - r() * 4, sy + len); c.stroke(); }
    c.globalAlpha = 0.5; for (let i = 0; i < 3; i++) { const t = 0.35 + i * 0.18, sx = px - w * (1 - t) ** 1.25 + 7; c.beginPath(); c.moveTo(sx, base - h * t + 6); c.lineTo(sx - 4, base - h * t + 20 + r() * 8); c.stroke(); }
    c.globalAlpha = 1;
  };
  if (twin) { peak(122, tall * 0.66, 46); peak(80, tall, 58); } else peak(94, tall, 66);
};
const conifers: Draw = (c, r) => {
  const tree = (x: number, y: number, h: number) => {
    c.beginPath(); c.moveTo(x, y - h);
    for (let i = 1; i <= 4; i++) { const w = h * 0.1 * i + 3, yy = y - h + (h * 0.86 * i) / 4; c.lineTo(x + w, yy); c.lineTo(x + w * 0.45, yy - 2); }
    for (let i = 4; i >= 1; i--) { const w = h * 0.1 * i + 3, yy = y - h + (h * 0.86 * i) / 4; c.lineTo(x - w * 0.45, yy - 2); c.lineTo(x - w, yy); }
    c.closePath(); c.fillStyle = 'rgba(88,104,66,.62)'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.moveTo(x, y - h * 0.14); c.lineTo(x, y); c.stroke();
    c.globalAlpha = 0.6; c.lineWidth = 1.3; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x + 2 + i * 2, y - h * (0.7 - i * 0.15)); c.lineTo(x + 5 + i * 2.4, y - h * (0.62 - i * 0.15)); c.stroke(); } c.globalAlpha = 1;
  };
  tree(70, 118, 58 + r() * 14); tree(128, 122, 54 + r() * 14); tree(98, 142, 74 + r() * 14); tree(56, 152, 50 + r() * 10); tree(140, 156, 52 + r() * 10);
};
const broadleaf: Draw = (c, r) => {
  const tree = (x: number, y: number, s: number) => {
    c.strokeStyle = INK; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s * 0.7); c.stroke();
    c.beginPath(); const n = 9; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, q = s * (0.62 + (i % 2) * 0.1 + r() * 0.05), px = x + Math.cos(a) * q, py = y - s * 1.15 + Math.sin(a) * q * 0.82; if (i) c.quadraticCurveTo(x + Math.cos(a - 0.35) * q * 1.22, y - s * 1.15 + Math.sin(a - 0.35) * q, px, py); else c.moveTo(px, py); }
    c.closePath(); c.fillStyle = 'rgba(128,134,74,.55)'; c.fill(); c.stroke();
    c.globalAlpha = 0.55; c.lineWidth = 1.3; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x + s * 0.12, y - s * 1.1, s * (0.2 + i * 0.1), 0.1, 1.2); c.stroke(); } c.globalAlpha = 1;
  };
  tree(66, 124, 27); tree(122, 118, 25); tree(96, 152, 31); tree(144, 156, 24);
};
function house(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, roof = '#a4553a') {
  c.fillStyle = '#f3e6c6'; c.strokeStyle = INK; c.lineWidth = 2.4; c.beginPath(); c.rect(x, y - h, w, h); c.fill(); c.stroke();
  c.fillStyle = roof; c.beginPath(); c.moveTo(x - 3, y - h); c.lineTo(x + w / 2, y - h - w * 0.55); c.lineTo(x + w + 3, y - h); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = INK; c.fillRect(x + w / 2 - 2, y - h * 0.62, 4, h * 0.34);
}
function tower(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, spire: number, roof = '#7f3b2c') {
  c.fillStyle = '#efe0bd'; c.strokeStyle = INK; c.lineWidth = 2.6; c.beginPath(); c.rect(x, y - h, w, h); c.fill(); c.stroke();
  c.fillStyle = roof; c.beginPath(); c.moveTo(x - 3, y - h); c.lineTo(x + w / 2, y - h - spire); c.lineTo(x + w + 3, y - h); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(80,52,28,.35)'; c.fillRect(x + w * 0.6, y - h + 1, w * 0.38, h - 2); c.fillStyle = INK; c.fillRect(x + w / 2 - 2, y - h * 0.8, 4, 9);
}
const town: Draw = (c) => { house(c, 40, 150, 36, 28); tower(c, 82, 150, 22, 56, 40); house(c, 110, 150, 40, 30); house(c, 62, 156, 30, 20, '#b66a45'); };
const city: Draw = (c) => {
  tower(c, 84, 128, 26, 74, 46); house(c, 48, 130, 34, 32); house(c, 114, 130, 36, 34); tower(c, 60, 134, 18, 48, 28); tower(c, 122, 134, 18, 52, 26);
  // Ringmur med krenelering och två porttorn.
  c.fillStyle = '#e6d3a8'; c.strokeStyle = INK; c.lineWidth = 2.8; c.beginPath(); c.moveTo(24, 134);
  for (let x = 24; x < 168; x += 12) { c.lineTo(x, 126); c.lineTo(x + 6, 126); c.lineTo(x + 6, 134); c.lineTo(x + 12, 134); }
  c.lineTo(168, 164); c.quadraticCurveTo(96, 176, 24, 164); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(80,52,28,.28)'; c.beginPath(); c.moveTo(120, 136); c.lineTo(168, 136); c.lineTo(168, 164); c.lineTo(120, 170); c.closePath(); c.fill();
  tower(c, 14, 166, 22, 48, 20, '#8a4a34'); tower(c, 156, 166, 22, 48, 20, '#8a4a34');
  c.fillStyle = INK; c.beginPath(); c.arc(96, 160, 10, Math.PI, 0); c.lineTo(106, 172); c.lineTo(86, 172); c.closePath(); c.fill();
};
const ship: Draw = (c) => {
  c.strokeStyle = INK; c.fillStyle = 'rgba(122,82,46,.88)'; c.lineWidth = 2.6;
  c.beginPath(); c.moveTo(34, 118); c.lineTo(48, 146); c.quadraticCurveTo(92, 160, 138, 146); c.lineTo(158, 104); c.lineTo(132, 106); c.lineTo(128, 122); c.lineTo(60, 124); c.closePath(); c.fill(); c.stroke();
  for (const [x, top, w, h] of [[62, 46, 34, 48], [98, 22, 44, 66], [134, 48, 26, 42]] as const) {
    c.lineWidth = 2.6; c.beginPath(); c.moveTo(x, 122); c.lineTo(x, top - 8); c.stroke();
    c.fillStyle = 'rgba(247,236,208,.95)'; c.beginPath(); c.moveTo(x - w / 2, top); c.lineTo(x + w / 2, top); c.quadraticCurveTo(x + w / 2 + 14, top + h / 2, x + w / 2, top + h); c.lineTo(x - w / 2, top + h); c.quadraticCurveTo(x - w / 2 + 14, top + h / 2, x - w / 2, top); c.fill(); c.lineWidth = 2; c.stroke();
    c.fillStyle = '#9c3b2c'; c.beginPath(); c.moveTo(x, top - 8); c.lineTo(x + 20, top - 4); c.lineTo(x, top + 1); c.closePath(); c.fill();
  }
  c.lineWidth = 1.8; for (const [x, y, w] of [[24, 158, 40], [84, 164, 46], [138, 156, 34]] as const) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 4, y - 6, x + w / 2, y); c.quadraticCurveTo(x + (w * 3) / 4, y + 6, x + w, y); c.stroke(); }
};
const serpent: Draw = (c) => {
  c.strokeStyle = INK; c.lineWidth = 2.6; c.fillStyle = 'rgba(112,134,112,.82)';
  const hump = (x: number, w: number, h: number) => { c.beginPath(); c.moveTo(x, 140); c.bezierCurveTo(x, 140 - h * 1.35, x + w, 140 - h * 1.35, x + w, 140); c.lineTo(x + w - 13, 140); c.bezierCurveTo(x + w - 13, 140 - h * 0.85, x + 13, 140 - h * 0.85, x + 13, 140); c.closePath(); c.fill(); c.stroke(); for (let i = 1; i < 7; i++) { const t = i / 7, a = Math.PI * (1 - t), px = x + w / 2 + (Math.cos(a) * w) / 2, py = 140 - Math.sin(a) * h; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * 7, py - 8); c.stroke(); } };
  hump(66, 46, 46); hump(118, 36, 30);
  c.beginPath(); c.moveTo(34, 142); c.bezierCurveTo(26, 96, 30, 62, 46, 48); c.bezierCurveTo(34, 40, 14, 48, 8, 60); c.lineTo(26, 62); c.lineTo(12, 72); c.bezierCurveTo(28, 78, 40, 74, 47, 68); c.bezierCurveTo(44, 92, 48, 120, 54, 142); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = INK; c.beginPath(); c.arc(34, 54, 2.8, 0, 7); c.fill();
  c.beginPath(); c.moveTo(158, 140); c.quadraticCurveTo(168, 116, 160, 104); c.lineTo(180, 100); c.lineTo(174, 118); c.quadraticCurveTo(176, 130, 168, 140); c.closePath(); c.fillStyle = 'rgba(112,134,112,.82)'; c.fill(); c.stroke();
  c.lineWidth = 1.8; for (const [x, w] of [[14, 50], [62, 60], [112, 60]] as const) { c.beginPath(); c.moveTo(x, 146); c.quadraticCurveTo(x + w / 4, 140, x + w / 2, 146); c.quadraticCurveTo(x + (w * 3) / 4, 152, x + w, 146); c.stroke(); }
};
const rose: Draw = (c) => {
  c.translate(96, 96); c.strokeStyle = INK; c.lineWidth = 1.6; for (const q of [58, 62, 40]) { c.beginPath(); c.arc(0, 0, q, 0, 7); c.stroke(); }
  for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * 58, Math.sin(a) * 58); c.lineTo(Math.cos(a) * (i % 4 ? 61 : 66), Math.sin(a) * (i % 4 ? 61 : 66)); c.stroke(); }
  const star = (len: number, w: number, off: number, dark: string, light: string) => { for (let i = 0; i < 4; i++) { c.save(); c.rotate(off + (i * Math.PI) / 2); for (const [s, f] of [[-1, light], [1, dark]] as const) { c.beginPath(); c.moveTo(0, 0); c.lineTo(s * w, -w); c.lineTo(0, -len); c.closePath(); c.fillStyle = f; c.fill(); c.lineWidth = 1.4; c.stroke(); } c.restore(); } };
  star(56, 9, Math.PI / 4, '#a06b3b', '#f3e6c6'); star(84, 12, 0, '#8d3426', '#f7ecd0');
  c.fillStyle = '#c79a4b'; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); c.stroke();
};
const FRAMES = [mountain(92, false), mountain(112, true), mountain(74, false), mountain(100, true), mountain(62, false), conifers, conifers, broadleaf, broadleaf, town, city, ship, serpent, rose] as const;
export type Engraving = 'town' | 'city' | 'ship' | 'serpent' | 'rose';
const NAMED: Record<Engraving, number> = { town: 9, city: 10, ship: 11, serpent: 12, rose: 13 };

let frames: Texture[] | null = null;
function atlas(): Texture[] {
  if (frames) return frames;
  const columns = 5, canvas = document.createElement('canvas'); canvas.width = columns * CELL; canvas.height = Math.ceil(FRAMES.length / columns) * CELL;
  const c = canvas.getContext('2d')!; c.lineJoin = 'round'; c.lineCap = 'round';
  FRAMES.forEach((draw, k) => { c.save(); c.translate((k % columns) * CELL, Math.floor(k / columns) * CELL); draw(c, seeded(k * 97 + 5)); c.restore(); });
  const sheet = Texture.from(canvas); sheet.source.autoGenerateMipmaps = true; sheet.source.scaleMode = 'linear'; sheet.source.update();
  frames = FRAMES.map((_, k) => new Texture({ source: sheet.source, frame: new Rectangle((k % columns) * CELL, Math.floor(k / columns) * CELL, CELL, CELL) }));
  return frames;
}
export function engraving(name: Engraving): Sprite { const s = new Sprite(atlas()[NAMED[name]]!); s.anchor.set(0.5, name === 'rose' ? 0.5 : 0.8); return s; }

/** Berg där den bakade höjdskrafferingen är tät, skog i skogsprovinserna. Placeringen är densamma varje gång. */
export function buildLandscape(assets: ParchmentAssets, map: AtlasMap): Container {
  const textures = atlas(), { meta, relief } = assets, layer = new Container(), r = seeded(1444), forest = new Set<number>(), desert = new Set<number>();
  const order = new Map(meta.provinces.map((id, k) => [id, k + 1]));
  for (const p of map.provinces) { const k = order.get(p.id); if (k && p.terrain === 'forest') forest.add(k); if (k && p.terrain === 'desert') desert.add(k); }
  const items: { x: number; y: number; k: number; size: number; alpha: number }[] = [];
  const put = (px: number, py: number, k: number, size: number, alpha: number) => items.push({ x: meta.x0 + px * meta.cell, y: meta.y0 + py * meta.cell, k, size, alpha });
  const inland = (px: number, py: number, q: number) => { for (const [dx, dy] of [[0, 0], [q, 0], [-q, 0], [0, -q], [0, q * 0.5]] as const) { const x = Math.round(px + dx), y = Math.round(py + dy); if (x < 0 || y < 0 || x >= meta.width || y >= meta.height || !assets.land[y * meta.width + x]) return false; } return true; };
  // Städernas platser hålls fria.
  const taken = map.provinces.filter((p) => p.kind === 'land').map((p) => [(p.center[0] - meta.x0) / meta.cell, (p.center[1] - meta.y0) / meta.cell] as const);
  const grid = new Map<string, (readonly [number, number])[]>(); for (const t of taken) { const key = `${t[0] >> 5}:${t[1] >> 5}`; grid.set(key, [...(grid.get(key) ?? []), t]); }
  const free = (px: number, py: number, q: number) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of grid.get(`${(px >> 5) + i}:${(py >> 5) + j}`) ?? []) if (Math.abs(t[0] - px) < q && Math.abs(t[1] - py) < q * 0.8) return false; return true; };
  const step = 19;
  for (let gy = 0; gy * step < meta.height; gy++) for (let gx = 0; gx * step < meta.width; gx++) {
    const px = gx * step + (gy % 2 ? step / 2 : 0) + (r() - 0.5) * 9, py = gy * step + (r() - 0.5) * 8, pick = r(), i = Math.round(py) * meta.width + Math.round(px), id = assets.ids[i];
    if (!id || !inland(px, py, 7) || !free(px, py, 11)) continue;
    const rough = relief.data[Math.min(relief.height - 1, (py / relief.cell) | 0) * relief.width + Math.min(relief.width - 1, (px / relief.cell) | 0)]!;
    if (rough > 0.55) put(px, py, Math.floor(pick * 5), 50 + Math.min(1, rough) * 34 + pick * 8, 0.95);
    else if (rough > 0.38 && pick < 0.42) put(px, py, pick < 0.22 ? 4 : 2, 38 + pick * 16, 0.8);
    else if (!desert.has(id) && (forest.has(id) ? pick < 0.72 : pick < 0.05)) { const north = meta.y0 + py * meta.cell < -950; put(px, py, (north ? 5 : 7) + (pick * 20 % 2 | 0), 38 + pick * 10, 0.88); }
  }
  items.sort((a, b) => a.y - b.y);
  for (const it of items) { const s = new Sprite(textures[it.k]!); s.anchor.set(0.5, 0.72); s.position.set(it.x, it.y); s.scale.set(it.size / CELL * (1 + 0.24)); s.alpha = it.alpha; layer.addChild(s); }
  layer.interactiveChildren = false;
  return layer;
}
