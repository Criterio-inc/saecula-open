// Kartritaren från stilprovet. /styleprov.html?stil=A|B|C ritar Östersjöprovet; ?karta=hela ritar fas 2:s karta,
// med valfritt utsnitt ?vy=längd,bredd,bredd-i-km.
import { Application, Container, Graphics, Sprite, Text, Texture, TextStyle } from 'pixi.js';
import { project, unproject, type Point, type MultiPolygon } from '../sim/geometry';
import { albers } from '../sim/albers';
import { geometryPath, heightField, hillshade, loadTerrainTiles, paint, type Grid } from './terrain';
import { hachures, paintAntique, paintAtlas, paintClean, type Layers } from './styles';
import { curvedLabel, labelShape, type LabelLook } from './labels';

interface Data {
  toLonLat: (p: Point) => Point;
  toMap: (p: Point) => Point;
  view: { center: Point; km: number; kmHigh: number };
  provinces: { id: string; name: string; owner: string; geometry: MultiPolygon }[];
  realms: { id: string; name: string; color: string; major: boolean; geometry: MultiPolygon }[];
  land: MultiPolygon;
  lakes: MultiPolygon[];
  rivers: { rank: number; points: Point[] }[];
  cities: { name: string; at: Point; capital?: boolean }[];
}

type StyleId = 'A' | 'B' | 'C';
const params = new URLSearchParams(location.search);
const styleId = (params.get('stil')?.toUpperCase() ?? 'A') as StyleId;
const R = 1.5; // rasterpixlar per skärmpunkt

interface Look {
  title: string; subtitle: string; background: number;
  coast: [number, number, number]; river: [number, number]; province: [number, number, number];
  label: LabelLook; minorLabel: LabelLook; city: { fill: number; ring: number; text: number; font: string; halo?: number };
}
const serif = '"Iowan Old Style", "Palatino", Georgia, serif';
const looks: Record<StyleId, Look> = {
  A: {
    title: 'Stil A', subtitle: 'Målad atlas', background: 0x1b2a33,
    coast: [0x24343a, 0.38, 0.7], river: [0x4f87a0, 0.9], province: [0x2a2620, 0.28, 0.7],
    label: { fontFamily: serif, fill: 0x1d1913, italic: false, upper: true, tracking: 0.32, alpha: 0.72, min: 13, max: 64, weight: '600' },
    minorLabel: { fontFamily: serif, fill: 0x1d1913, italic: false, upper: true, tracking: 0.2, alpha: 0.66, min: 9, max: 18, weight: '600' },
    city: { fill: 0xf3ead2, ring: 0x2a2116, text: 0x1e1a14, font: serif, halo: 0xf1e7cc },
  },
  B: {
    title: 'Stil B', subtitle: 'Antik karta', background: 0x2b2116,
    coast: [0x4a321c, 0.9, 1.2], river: [0x50626b, 0.85], province: [0x6a4b2c, 0.45, 0.6],
    label: { fontFamily: serif, fill: 0x46301b, italic: true, upper: false, tracking: 0.28, alpha: 0.85, min: 13, max: 58 },
    minorLabel: { fontFamily: serif, fill: 0x46301b, italic: true, upper: false, tracking: 0.12, alpha: 0.8, min: 9, max: 17 },
    city: { fill: 0x8a2f22, ring: 0x3f2a16, text: 0x3f2a16, font: serif },
  },
  C: {
    title: 'Stil C', subtitle: 'Ren och modern', background: 0xdfe8ee,
    coast: [0x6f8c99, 0.5, 0.9], river: [0x8fb1c3, 1], province: [0xffffff, 0.55, 0.9],
    label: { fontFamily: '"Avenir Next", "Helvetica Neue", system-ui, sans-serif', fill: 0x24323a, italic: false, upper: true, tracking: 0.4, alpha: 0.62, min: 12, max: 44, weight: '600' },
    minorLabel: { fontFamily: '"Avenir Next", "Helvetica Neue", system-ui, sans-serif', fill: 0x24323a, italic: false, upper: true, tracking: 0.25, alpha: 0.58, min: 8, max: 14, weight: '600' },
    city: { fill: 0xffffff, ring: 0x2c3a42, text: 0x24323a, font: '"Avenir Next", system-ui, sans-serif', halo: 0xffffff },
  },
};

async function main(): Promise<void> {
  const look = looks[styleId] ?? looks.A;
  const status = document.getElementById('status')!;
  const data = await loadData();
  await loadTerrainTiles();

  const width = window.innerWidth, height = window.innerHeight;
  const w = Math.round(width * R), h = Math.round(height * R);
  const vy = params.get('vy')?.split(',').map(Number);
  const viewKm = vy?.[2] ?? Math.max(data.view.km, data.view.kmHigh * (w / h));
  const kmPerPixel = viewKm / w;
  const [cx, cy] = vy ? data.toMap([vy[0]!, vy[1]!]) : data.view.center;
  const grid: Grid = { w, h, kmPerPixel, view: { x0: cx - viewKm / 2, y0: cy - (h * kmPerPixel) / 2, width: viewKm, height: h * kmPerPixel } };

  status.textContent = 'Räknar terräng …';
  await new Promise((r) => setTimeout(r, 0));
  const heightMap = heightField(grid, data.toLonLat);
  const lat = new Float32Array(w * h);
  for (let j = 0; j < h; j += 1) {
    const [, la] = data.toLonLat([grid.view.x0 + w * 0.5 * kmPerPixel, grid.view.y0 + j * kmPerPixel]);
    for (let i = 0; i < w; i++) lat[j * w + i] = la;
  }
  const shade = hillshade(grid, heightMap, styleId === 'B' ? 9 : 7);
  const land = paint(grid, (ctx) => {
    ctx.fillStyle = '#fff';
    ctx.fill(geometryPath(grid, data.land));
    ctx.globalCompositeOperation = 'destination-out';
    for (const lake of data.lakes) ctx.fill(geometryPath(grid, lake));
  });
  const color = new Map(data.realms.map((r) => [r.id, r.color]));
  const realm = paint(grid, (ctx) => {
    for (const p of data.provinces) { ctx.fillStyle = color.get(p.owner) ?? '#999'; ctx.fill(geometryPath(grid, p.geometry)); }
  });
  const layers: Layers = { grid, height: heightMap, shade, land, realm, lat };

  status.textContent = 'Målar …';
  await new Promise((r) => setTimeout(r, 0));
  const image = styleId === 'B' ? paintAntique(layers) : styleId === 'C' ? paintClean(layers) : paintAtlas(layers);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.putImageData(image, 0, 0);
  if (styleId === 'B') hachures(layers, ctx, '#4b331d');

  const app = new Application();
  await app.init({ width, height, background: look.background, antialias: true, resolution: window.devicePixelRatio, autoDensity: true });
  document.getElementById('map')!.appendChild(app.canvas);
  const root = new Container();
  root.scale.set(1 / R);
  app.stage.addChild(root);
  root.addChild(new Sprite(Texture.from(canvas)));

  const toScreen = (p: Point): [number, number] => [(p[0] - grid.view.x0) / kmPerPixel, (p[1] - grid.view.y0) / kmPerPixel];
  const flat = (ring: Point[]) => ring.flatMap((p) => toScreen(p));
  const outline = (g: Graphics, geometry: MultiPolygon, stroke: [number, number, number], dashed = false) => {
    for (const polygon of geometry) for (const ring of polygon) {
      if (dashed) dashedLine(g, ring.map(toScreen), 7 * R, 3 * R, stroke);
      else g.poly(flat(ring), true).stroke({ color: stroke[0], alpha: stroke[1], width: stroke[2] * R, join: 'round' });
    }
  };

  const rivers = new Graphics();
  for (const river of data.rivers) {
    const pts = river.points.map(toScreen);
    const widthPx = river.rank <= 4 ? 1.7 : river.rank <= 6 ? 1.15 : 0.75;
    rivers.moveTo(pts[0]![0], pts[0]![1]);
    for (const p of pts.slice(1)) rivers.lineTo(p[0], p[1]);
    rivers.stroke({ color: look.river[0], alpha: look.river[1], width: widthPx * R, cap: 'round', join: 'round' });
  }
  root.addChild(rivers);

  const provinceLines = new Graphics();
  const fade = Math.min(1, 1600 / viewKm);
  for (const p of data.provinces) outline(provinceLines, p.geometry, [look.province[0], look.province[1] * fade, look.province[2]]);
  root.addChild(provinceLines);


  const coast = new Graphics();
  outline(coast, data.land, look.coast);
  root.addChild(coast);

  status.textContent = 'Skriver namn …';
  const labels = new Container();
  for (const r of [...data.realms].sort((a, b) => Number(b.major) - Number(a.major))) {
    const shape = labelShape(grid, r.geometry, r.major ? 62 : 30);
    if (!shape) continue;
    const label = curvedLabel(r.name, shape, r.major ? look.label : look.minorLabel, 1);
    if (label) { for (const t of label.children) (t as Text).resolution = window.devicePixelRatio * R; labels.addChild(label); }
  }
  root.addChild(labels);

  const cities = new Container();
  const taken: [number, number, number, number][] = [];
  const free = (b: [number, number, number, number]) => !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
  for (const c of [...data.cities].sort((a, b) => Number(b.capital) - Number(a.capital))) {
    const [x, y] = toScreen(c.at);
    if (x < 0 || y < 0 || x > w || y > h) continue;
    // Namn som skulle krocka med ett redan utplacerat hoppas över; huvudstäder går först.
    const box: [number, number, number, number] = [x - 5 * R, y - 8 * R, x + (c.name.length * 7 + 14) * R, y + 8 * R];
    if (!free(box)) continue;
    taken.push(box);
    const dot = new Graphics();
    const size = (c.capital ? 3.6 : 2.6) * R;
    if (styleId === 'B') {
      dot.circle(x, y, size * 0.9).fill({ color: look.city.fill }).stroke({ color: look.city.ring, width: 0.8 * R });
      if (c.capital) dot.circle(x, y, size * 1.6).stroke({ color: look.city.ring, width: 0.7 * R });
    } else if (c.capital) {
      dot.rect(x - size, y - size, size * 2, size * 2).fill({ color: look.city.fill }).stroke({ color: look.city.ring, width: 1.2 * R });
    } else {
      dot.circle(x, y, size).fill({ color: look.city.fill }).stroke({ color: look.city.ring, width: 1.1 * R });
    }
    cities.addChild(dot);
    const name = new Text({
      text: c.name,
      style: new TextStyle({
        fontFamily: look.city.font, fontSize: (c.capital ? 13 : 11.5) * R, fill: look.city.text, fontStyle: styleId === 'B' ? 'italic' : 'normal',
        fontWeight: styleId === 'C' && c.capital ? '600' : '400', stroke: look.city.halo !== undefined ? { color: look.city.halo, width: 3 * R, join: 'round' } : undefined,
      }),
    });
    name.resolution = window.devicePixelRatio;
    name.anchor.set(0, 0.5);
    name.position.set(x + size + 4 * R, y);
    cities.addChild(name);
  }
  root.addChild(cities);
  const whole = params.get('karta') === 'hela';
  if (!whole) root.addChild(armyToken(toScreen(data.toMap([17.2, 59.55])), styleId));
  if (styleId === 'B') { const [rx, ry] = toScreen(data.toMap(whole ? [-17, 44] : [17.6, 55.6])); root.addChild(compassRose(rx, ry)); }
  root.addChild(frame(w, h, styleId));

  status.remove();
  document.body.dataset.ready = 'true';
  document.getElementById('plate')!.innerHTML = `<b>${look.title}</b><span>${look.subtitle}</span><small>${whole ? 'Europa 1 januari 1444 · fas 2, utkast' : 'Östersjön 1 januari 1444 · stilprov'}</small>`;
}

/** Läser antingen Östersjöprovet eller fas 2:s hela karta och ger dem samma form. */
async function loadData(): Promise<Data> {
  if (params.get('karta') !== 'hela') {
    const raw = await (await fetch('/styleprov/baltic.json')).json();
    const center = raw.center as Point;
    return { ...raw, toLonLat: (p: Point) => unproject(p, center), toMap: (p: Point) => project(p, center), view: { center: project([20.5, 58.3], center), km: 2050, kmHigh: 0 } };
  }
  const raw = await (await fetch('/map2/render.json')).json();
  const projection = albers({ standard: raw.projection.standard, center: raw.projection.center });
  const byOwner = new Map<string, MultiPolygon>();
  for (const p of raw.provinces) byOwner.set(p.owner, [...(byOwner.get(p.owner) ?? []), ...p.geometry]);
  const counts = new Map<string, number>();
  for (const p of raw.provinces) counts.set(p.owner, (counts.get(p.owner) ?? 0) + 1);
  const f = raw.frame;
  const vy = params.get('vy')?.split(',').map(Number);
  const zoomed = (vy?.[2] ?? f.x1 - f.x0) < 2600;
  const capitals = new Set(raw.realms.map((r: { id: string; capital: string }) => `${r.id}:${r.capital}`));
  return {
    toLonLat: (p) => projection.unproject(p), toMap: (p) => projection.project(p),
    view: { center: [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2], km: f.x1 - f.x0, kmHigh: f.y1 - f.y0 },
    provinces: raw.provinces,
    realms: raw.realms.map((r: { id: string; name: string; color: string }) => ({ ...r, major: (counts.get(r.id) ?? 0) >= 4, geometry: byOwner.get(r.id) ?? [] })),
    land: raw.land, lakes: [raw.lakes],
    rivers: raw.rivers.map((points: Point[]) => ({ rank: 6, points })),
    cities: raw.provinces
      .map((p: { owner: string; town: string; center: Point }) => ({ name: p.town, at: p.center, capital: capitals.has(`${p.owner}:${p.town}`), size: counts.get(p.owner) ?? 0 }))
      .filter((c: { capital: boolean; size: number }) => zoomed || (c.capital && c.size >= 3))
      .sort((a: { size: number }, b: { size: number }) => b.size - a.size),
  };
}

function dashedLine(g: Graphics, pts: [number, number][], dash: number, gap: number, stroke: [number, number, number]): void {
  let draw = true, left = dash;
  for (let k = 1; k < pts.length; k++) {
    let [x0, y0] = pts[k - 1]!;
    const [x1, y1] = pts[k]!;
    let seg = Math.hypot(x1 - x0, y1 - y0);
    const ux = (x1 - x0) / (seg || 1), uy = (y1 - y0) / (seg || 1);
    while (seg > 0) {
      const step = Math.min(seg, left);
      const nx = x0 + ux * step, ny = y0 + uy * step;
      if (draw) g.moveTo(x0, y0).lineTo(nx, ny);
      x0 = nx; y0 = ny; seg -= step; left -= step;
      if (left <= 0) { draw = !draw; left = draw ? dash : gap; }
    }
  }
  g.stroke({ color: stroke[0], alpha: stroke[1], width: stroke[2] * R, cap: 'round' });
}

/** En svensk armé vid Stockholm, för att se hur pjäser smälter in i stilen. */
function armyToken([x, y]: [number, number], style: StyleId): Container {
  const c = new Container();
  const g = new Graphics();
  const s = R;
  if (style === 'A') {
    g.roundRect(x - 22 * s, y - 13 * s, 44 * s, 26 * s, 4 * s).fill({ color: 0x14212b, alpha: 0.88 }).stroke({ color: 0xd9b25c, width: 1.4 * s });
    g.rect(x - 18 * s, y - 9 * s, 16 * s, 18 * s).fill(0x3f6fb0);
    g.rect(x - 18 * s, y - 1.8 * s, 16 * s, 3.6 * s).fill(0xe8c547);
    g.rect(x - 12 * s, y - 9 * s, 3.6 * s, 18 * s).fill(0xe8c547);
  } else if (style === 'B') {
    g.moveTo(x, y + 14 * s).lineTo(x, y - 18 * s).stroke({ color: 0x3f2a16, width: 1.4 * s });
    g.poly([x, y - 18 * s, x + 24 * s, y - 14 * s, x + 18 * s, y - 9 * s, x + 24 * s, y - 4 * s, x, y - 6 * s]).fill({ color: 0x3f6fb0, alpha: 0.85 }).stroke({ color: 0x3f2a16, width: 1 * s });
  } else {
    g.circle(x, y, 15 * s).fill(0xffffff).stroke({ color: 0x3f6fb0, width: 3 * s });
  }
  c.addChild(g);
  const label = new Text({
    text: style === 'C' ? '8k' : '8 000',
    style: new TextStyle({ fontFamily: style === 'C' ? '"Avenir Next", system-ui' : serif, fontSize: (style === 'C' ? 12 : 12) * s, fill: style === 'A' ? 0xf1e4c2 : style === 'B' ? 0x3f2a16 : 0x24323a, fontWeight: '600', fontStyle: style === 'B' ? 'italic' : 'normal' }),
  });
  label.resolution = window.devicePixelRatio;
  label.anchor.set(style === 'A' ? 0 : 0.5, 0.5);
  label.position.set(style === 'A' ? x + 1 * s : style === 'B' ? x + 12 * s : x, style === 'B' ? y + 4 * s : y);
  c.addChild(label);
  return c;
}

function compassRose(x: number, y: number): Graphics {
  const g = new Graphics();
  const r = 46 * R, ink = 0x4a321c;
  g.circle(x, y, r * 0.72).stroke({ color: ink, alpha: 0.6, width: 1 * R });
  g.circle(x, y, r * 0.78).stroke({ color: ink, alpha: 0.35, width: 0.6 * R });
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - Math.PI / 2, long = k % 2 === 0 ? r : r * 0.55, side = r * 0.12;
    const tip = [x + Math.cos(a) * long, y + Math.sin(a) * long];
    const l = [x + Math.cos(a - Math.PI / 2) * side, y + Math.sin(a - Math.PI / 2) * side];
    const rr = [x + Math.cos(a + Math.PI / 2) * side, y + Math.sin(a + Math.PI / 2) * side];
    g.poly([x, y, tip[0]!, tip[1]!, l[0]!, l[1]!]).fill({ color: ink, alpha: 0.85 });
    g.poly([x, y, tip[0]!, tip[1]!, rr[0]!, rr[1]!]).fill({ color: 0xeadbb8, alpha: 0.9 }).stroke({ color: ink, width: 0.6 * R, alpha: 0.8 });
  }
  return g;
}

function frame(w: number, h: number, style: StyleId): Graphics {
  const g = new Graphics();
  if (style === 'A') {
    g.rect(6 * R, 6 * R, w - 12 * R, h - 12 * R).stroke({ color: 0xc9a85c, alpha: 0.75, width: 1.2 * R });
  } else if (style === 'B') {
    g.rect(10 * R, 10 * R, w - 20 * R, h - 20 * R).stroke({ color: 0x4a321c, alpha: 0.85, width: 2.2 * R });
    g.rect(16 * R, 16 * R, w - 32 * R, h - 32 * R).stroke({ color: 0x4a321c, alpha: 0.6, width: 0.8 * R });
  }
  return g;
}

main().catch((error) => { document.getElementById('status')!.textContent = String(error); console.error(error); });
