// Provsida för kartmotorn (parchment.html), utan resten av spelet.
import { Application, Container } from 'pixi.js';
import { loadParchment } from './assets';
import { createGlaze } from './glaze';
import mapUrl from '../../../data/map.json?url';
import countries from '../../../data/countries.json';

const host = document.getElementById('map')!;
const app = new Application();
await app.init({ preference: 'webgl', background: '#2b2116', resizeTo: host, antialias: true, resolution: Math.min(devicePixelRatio, 2), autoDensity: true });
host.appendChild(app.canvas);
const [assets, map] = await Promise.all([loadParchment(), fetch(mapUrl).then((r) => r.json())]);
const m = assets.meta, frame = { x0: m.x0, y0: m.y0, x1: m.x0 + m.width * m.cell, y1: m.y0 + m.height * m.cell };
const glaze = createGlaze(frame, assets.textures, m.distanceScale);
const owners = new Map<string, string | null>(map.provinces.map((p: { id: string; owner: string | null }) => [p.id, p.owner]));
const color = new Map(countries.map((c: { id: string; color: string }) => [c.id, parseInt(c.color.slice(1), 16)]));
const index = new Map(countries.map((c: { id: string }, k: number) => [c.id, k + 1]));
glaze.setTable(m.provinces.map((id) => { const o = owners.get(id); return o ? color.get(o) ?? null : null; }), m.provinces.map((id) => index.get(owners.get(id) ?? '') ?? 0));
const world = new Container();
world.addChild(glaze.mesh);
app.stage.addChild(world);
const scale = Math.min(host.clientWidth / (frame.x1 - frame.x0), host.clientHeight / (frame.y1 - frame.y0));
world.scale.set(scale);
world.position.set((host.clientWidth - (frame.x1 - frame.x0) * scale) / 2 - frame.x0 * scale, (host.clientHeight - (frame.y1 - frame.y0) * scale) / 2 - frame.y0 * scale);
const params = new URLSearchParams(location.search), focus = params.get('vy')?.split(',').map(Number);
if (focus) { const z = focus[2]!; world.scale.set(scale * z); world.position.set(host.clientWidth / 2 - focus[0]! * scale * z, host.clientHeight / 2 - focus[1]! * scale * z); }
document.body.dataset.ready = 'true';
