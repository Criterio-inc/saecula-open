// Riksnamn som följer rikets form, i stil med kartor från Paradox spel.
import { Container, Text, CanvasTextMetrics, TextStyle } from 'pixi.js';
import { geometryPath, type Grid } from './terrain';
import type { MultiPolygon } from '../sim/geometry';

export interface LabelShape { cx: number; cy: number; angle: number; length: number; thickness: number; bend: number }

const STEP = 6;

/** Rikets största sammanhängande landyta i skärmpixlar, med huvudaxel och böj. */
export function labelShape(grid: Grid, geometry: MultiPolygon, maxAngle = 62): LabelShape | null {
  const w = Math.ceil(grid.w / STEP), h = Math.ceil(grid.h / STEP);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(1 / STEP, 1 / STEP);
  ctx.fill(geometryPath(grid, geometry));
  const alpha = ctx.getImageData(0, 0, w, h).data;
  const margin = 50 / STEP;
  const inside = (i: number) => {
    const x = i % w, y = (i / w) | 0;
    return alpha[i * 4 + 3]! > 127 && x > margin && y > margin && x < w - margin && y < h - margin;
  };
  return shapeFromMask(inside, w, h, STEP, maxAngle);
}

/** Samma beräkning på en färdig mask (w × h celler om step enheter vardera), t.ex. ur kartbordets provinsraster. */
export function shapeFromMask(inside: (i: number) => boolean, w: number, h: number, step: number, maxAngle = 62): LabelShape | null {
  // Största sammanhängande komponenten.
  const seen = new Uint8Array(w * h);
  let best: number[] = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || !inside(start)) continue;
    const stack = [start], part: number[] = [];
    seen[start] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      part.push(i);
      const x = i % w, y = (i / w) | 0;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (!seen[n] && inside(n)) { seen[n] = 1; stack.push(n); }
      }
    }
    if (part.length > best.length) best = part;
  }
  if (best.length < 6) return null;

  const pts = best.map((i) => [(i % w) * step, ((i / w) | 0) * step] as const);
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of pts) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
  let angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  if (angle > Math.PI / 2) angle -= Math.PI;
  if (angle < -Math.PI / 2) angle += Math.PI;
  const limit = (maxAngle * Math.PI) / 180;
  angle = Math.max(-limit, Math.min(limit, angle));
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const along = pts.map(([x, y]) => (x - mx) * ux + (y - my) * uy).sort((a, b) => a - b);
  const across = pts.map(([x, y]) => -(x - mx) * uy + (y - my) * ux).sort((a, b) => a - b);
  const q = (arr: number[], f: number) => arr[Math.floor(f * (arr.length - 1))]!;
  const length = q(along, 0.93) - q(along, 0.07);
  const thickness = q(across, 0.85) - q(across, 0.15);
  // Böj: andragradsanpassning av tvärläget mot längsläget.
  let st2 = 0, st2v = 0;
  for (const [x, y] of pts) {
    const t = ((x - mx) * ux + (y - my) * uy) / Math.max(1, length / 2);
    const v = -(x - mx) * uy + (y - my) * ux;
    st2 += (t * t - 0.33) ** 2; st2v += (t * t - 0.33) * v;
  }
  const bend = Math.max(-0.12, Math.min(0.12, st2v / Math.max(1, st2) / Math.max(1, length)));
  return keepOnLand({ cx: mx, cy: my, angle, length, thickness, bend }, new Set(best), w, h, limit, step);
}

/**
 * Huvudaxeln genom ett rike som omsluter ett hav (Sverige runt Bottenhavet) kan hamna ute på vattnet.
 * Prova närliggande vinklar och lägen och behåll linjen som ligger längst inne i riket, kortad till landet.
 */
function keepOnLand(shape: LabelShape, inside: Set<number>, w: number, h: number, limit: number, step: number): LabelShape {
  const at = (x: number, y: number) => {
    const gx = Math.round(x / step), gy = Math.round(y / step);
    return gx >= 0 && gy >= 0 && gx < w && gy < h && inside.has(gy * w + gx);
  };
  const samples = 25;
  const run = (cx: number, cy: number, angle: number, length: number) => {
    const ux = Math.cos(angle), uy = Math.sin(angle);
    let bestStart = 0, bestLength = 0, start = -1;
    for (let k = 0; k <= samples; k++) {
      const t = -length / 2 + (length * k) / samples;
      const ok = k < samples + 1 && at(cx + t * ux, cy + t * uy);
      if (ok && start < 0) start = k;
      if ((!ok || k === samples) && start >= 0) {
        const end = ok ? k : k - 1;
        if (end - start > bestLength) { bestLength = end - start; bestStart = start; }
        start = -1;
      }
    }
    return { from: -length / 2 + (length * bestStart) / samples, span: (length * bestLength) / samples };
  };
  let best = { ...shape, score: -1 };
  for (const da of [0, -0.17, 0.17, -0.35, 0.35]) {
    const angle = Math.max(-limit, Math.min(limit, shape.angle + da));
    const ux = Math.cos(angle), uy = Math.sin(angle);
    for (const across of [0, -0.25, 0.25, -0.5, 0.5]) for (const along of [0, -0.15, 0.15]) {
      const cx = shape.cx - across * shape.thickness * uy + along * shape.length * ux;
      const cy = shape.cy + across * shape.thickness * ux + along * shape.length * uy;
      const { from, span } = run(cx, cy, angle, shape.length);
      // Längre sammanhängande landsträcka vinner; avvikelse från grundläget kostar lite.
      const score = span - (Math.abs(da) * 0.3 + Math.abs(across) * 0.2 + Math.abs(along) * 0.2) * shape.length;
      if (score > best.score) {
        const mid = from + span / 2;
        best = { cx: cx + mid * ux, cy: cy + mid * uy, angle, length: span, thickness: shape.thickness, bend: da === 0 && span > shape.length * 0.9 ? shape.bend : 0, score };
      }
    }
  }
  const { score: _score, ...result } = best;
  return result;
}

export interface LabelLook { fontFamily: string; fill: number; italic: boolean; upper: boolean; tracking: number; alpha: number; weight?: string; stroke?: { color: number; width: number }; min: number; max: number }

/** Lägger ut bokstäverna längs en svag båge genom rikets huvudaxel. */
export function curvedLabel(name: string, shape: LabelShape, look: LabelLook, scale: number): Container | null {
  const text = look.upper ? name.toLocaleUpperCase('sv') : name;
  const chars = [...text];
  const room = shape.length * 0.78;
  let size = Math.min(look.max, room / (chars.length * (0.62 + look.tracking)), shape.thickness * 0.55);
  size = Math.min(look.max, size);
  if (size < look.min) return null;
  const style = new TextStyle({
    fontFamily: look.fontFamily, fontSize: size * scale, fill: look.fill, fontStyle: look.italic ? 'italic' : 'normal',
    fontWeight: (look.weight ?? '400') as '400', stroke: look.stroke ? { color: look.stroke.color, width: look.stroke.width * scale } : undefined,
  });
  const widths = chars.map((c) => CanvasTextMetrics.measureText(c, style).width / scale + size * look.tracking);
  const total = widths.reduce((s, x) => s + x, 0) - size * look.tracking;
  const container = new Container();
  container.alpha = look.alpha;
  const ux = Math.cos(shape.angle), uy = Math.sin(shape.angle);
  const half = Math.max(1, shape.length / 2);
  const offset = (s: number) => shape.bend * shape.length * ((s / half) ** 2 - 0.33);
  let s = -total / 2;
  for (let k = 0; k < chars.length; k++) {
    const mid = s + (widths[k]! - size * look.tracking) / 2;
    const v = offset(mid);
    const slope = Math.atan((2 * shape.bend * shape.length * mid) / (half * half));
    const glyph = new Text({ text: chars[k]!, style });
    glyph.anchor.set(0.5);
    glyph.scale.set(1 / scale);
    glyph.position.set(shape.cx + mid * ux - v * uy, shape.cy + mid * uy + v * ux);
    glyph.rotation = shape.angle + slope;
    container.addChild(glyph);
    s += widths[k]!;
  }
  return container;
}
