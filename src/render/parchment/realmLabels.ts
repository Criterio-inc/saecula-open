// Böjda riksnamn i kartans egen skala, beräknade ur provinsrastret. Bokstäverna är bitmappstext ur en gemensam
// glyfatlas, så att hundratals namn inte blir hundratals egna texturer.
import { BitmapFont, BitmapText, Container } from 'pixi.js';
import { shapeFromMask, type LabelShape } from '../../styleprov/labels';
import type { ParchmentAssets } from './assets';

const FONT = 'saecula-realm';
const STEP = 4; // rasterpixlar per maskcell, ungefär 8 km
let installed = '';

export interface RealmLabel { id: string; container: Container; size: number }

function ensureFont(characters: string): void {
  const chars = [...new Set(characters + 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZåäöÅÄÖ-’\' ')].sort().join('');
  if (installed === chars) return;
  if (installed) BitmapFont.uninstall(FONT);
  BitmapFont.install({
    name: FONT, chars, resolution: 2, padding: 4,
    style: { fontFamily: '"Iowan Old Style", Palatino, Georgia, serif', fontStyle: 'italic', fontWeight: '600', fontSize: 64, fill: '#33200f', stroke: { color: '#f3e7c8', width: 7, alpha: 0.62, join: 'round' } },
  });
  installed = chars;
}

/** Ett namn per rike, längs rikets största sammanhängande landyta. */
export function buildRealmLabels(assets: ParchmentAssets, ownerOf: (provinceIndex: number) => string | null, names: Map<string, string>): RealmLabel[] {
  const { meta } = assets, W = meta.width, H = meta.height;
  const w = Math.ceil(W / STEP), h = Math.ceil(H / STEP), unit = STEP * meta.cell;
  // Grov ägarmask med index per rike, och varje rikes utbredning.
  const realmIndex = new Map<string, number>(), owners: string[] = [];
  const cells = new Int32Array(w * h).fill(-1);
  const boxes: [number, number, number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (Math.min(H - 1, y * STEP + 2)) * W + Math.min(W - 1, x * STEP + 2);
    const id = assets.ids[i]!;
    if (!id || !assets.land[i]) continue;
    const owner = ownerOf(id - 1);
    if (!owner || !names.has(owner)) continue;
    let k = realmIndex.get(owner);
    if (k === undefined) { k = owners.length; realmIndex.set(owner, k); owners.push(owner); boxes.push([x, y, x, y]); }
    cells[y * w + x] = k;
    const b = boxes[k]!; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
  }
  ensureFont([...names.values()].join(''));
  const labels: RealmLabel[] = [];
  owners.forEach((owner, k) => {
    const [bx0, by0, bx1, by1] = boxes[k]!, cw = bx1 - bx0 + 1, ch = by1 - by0 + 1;
    const shape = shapeFromMask((i) => cells[(by0 + ((i / cw) | 0)) * w + bx0 + (i % cw)] === k, cw, ch, unit, 55);
    if (!shape) return;
    const placed = { ...shape, cx: shape.cx + meta.x0 + bx0 * unit, cy: shape.cy + meta.y0 + by0 * unit };
    const label = curved(names.get(owner)!, placed);
    if (label) labels.push({ id: owner, ...label });
  });
  return labels.sort((a, b) => b.size - a.size);
}

/** Bokstäverna längs en svag båge genom rikets huvudaxel; storlek i kilometer. */
function curved(name: string, shape: LabelShape): { container: Container; size: number } | null {
  const chars = [...name];
  const tracking = 0.28;
  const size = Math.min(160, shape.length * 0.8 / (chars.length * (0.55 + tracking)), shape.thickness * 0.6);
  if (!(size > 6)) return null;
  const glyphs = chars.map((c) => new BitmapText({ text: c, style: { fontFamily: FONT, fontSize: size } }));
  const widths = glyphs.map((g) => g.width + size * tracking);
  const total = widths.reduce((s, x) => s + x, 0) - size * tracking;
  const container = new Container();
  const ux = Math.cos(shape.angle), uy = Math.sin(shape.angle), half = Math.max(1, shape.length / 2);
  const offset = (s: number) => shape.bend * shape.length * ((s / half) ** 2 - 0.33);
  let s = -total / 2;
  glyphs.forEach((glyph, k) => {
    const mid = s + (widths[k]! - size * tracking) / 2, v = offset(mid);
    glyph.anchor.set(0.5);
    glyph.position.set(shape.cx + mid * ux - v * uy, shape.cy + mid * uy + v * ux);
    glyph.rotation = shape.angle + Math.atan((2 * shape.bend * shape.length * mid) / (half * half));
    container.addChild(glyph);
    s += widths[k]!;
  });
  container.alpha = 0.94;
  return { container, size };
}
