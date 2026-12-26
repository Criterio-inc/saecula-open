// Arméer, flottor, slag och belägringar som pjäser på kartbordet. Pjäserna går mellan provinserna i takt med spelklockan,
// styrkor på samma plats blir en trave i stället för en rad, och strid och belägring syns där de pågår.
import { Assets, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import heraldry from '../../../data/heraldry.json';
import type { Formation, MilitaryState, Navigation } from '../../data/militarySchema';
import type { AtlasMap } from '../../data/mapSchema';
import type { CountryRecord } from '../../data/countrySchema';
import type { Locale } from '../../data/schema';
import type { Point } from '../../sim/geometry';
import type { LabelCandidate } from '../labelLayout';
import { engraving } from './engraving';

const INK = 0x3a2614, SERIF = '"Iowan Old Style", Palatino, Georgia, serif';
interface Piece { key: string; marker: Container; flag: Container | null; label: Text; count: Text; body: Container; styleKey: string; ids: string[]; owner: string; kind: 'army' | 'fleet'; at: Point; target: Point; step: number; shown: boolean; total: number; own: string; badge: string; sign: Graphics; lit: boolean }
interface Clash { marker: Container; left: Graphics; right: Graphics; swords: Graphics; puffs: Graphics[]; ring: Graphics; at: Point; siege: boolean; share: number; progress: number; colors: [number, number] }
const ARMS = new Map(heraldry.realms.map((r) => [r.countryId, r]));
const armsTextures = new Map<string, Texture | null>();
let armsRevision = 0;
function armsTexture(countryId: string, loaded: () => void): Texture | null {
  if (armsTextures.has(countryId)) return armsTextures.get(countryId)!;
  const arms = ARMS.get(countryId); armsTextures.set(countryId, null);
  if (arms) void Assets.load<Texture>({ src: `${import.meta.env.BASE_URL}art/${arms.file}`, data: { resolution: 3 } })
    .then((texture) => { armsTextures.set(countryId, texture); armsRevision++; loaded(); }).catch(() => undefined);
  return null;
}
const darker = (c: number, k: number) => (((c >> 16) & 255) * k << 16) | (((c >> 8) & 255) * k << 8) | ((c & 255) * k);
const size = (f: Formation) => f.units.reduce((sum, u) => sum + u.strength, 0);

export function createForces(forceLayer: Container, fortLayer: Container, routeLayer: Graphics, map: AtlasMap, countries: CountryRecord[], locale: () => Locale, onRedraw?: () => void) {
  const centers = new Map(map.provinces.map((p) => [p.id, p.center])), colors = new Map(countries.map((c) => [c.id, parseInt(c.color.slice(1), 16)]));
  const pieces = new Map<string, Piece>(), clashes = new Map<string, Clash>(), forts = new Map<string, { marker: Container; occupied: boolean }>();
  const longest = new Map<string, { leg: string; days: number }>();
  const pieceLayer = new Container(), clashLayer = new Container(); forceLayer.addChild(pieceLayer, clashLayer); pieceLayer.sortableChildren = true;
  let state: MilitaryState | null = null, navigation: Navigation = {}, active: string | null = null, player: string | null = null;
  let fortMarkers: Container[] = [], fortsVisible = false, overview = true, unit = 1, scaleNow = 1;
  const position = (id: string): Point => navigation[id]?.center ?? centers.get(id) ?? [0, 0];

  /** Tre pikenerare på en träfot med rikets fana, eller ett litet örlogsskepp. */
  function body(kind: 'army' | 'fleet', color: number, owner: string, many: boolean): { body: Container; flag: Container | null } {
    const box = new Container(), g = new Graphics();
    g.ellipse(3, 13, 19, 5.5).fill({ color: 0x1c1208, alpha: 0.32 });
    if (kind === 'fleet') {
      const s = engraving('ship'); s.scale.set(0.24); s.position.set(0, 12); box.addChild(g, s);
      const pennant = new Graphics().moveTo(1, -27).lineTo(15, -23.5).lineTo(1, -20).closePath().fill({ color }).stroke({ color: INK, width: 1 });
      box.addChild(pennant); return { body: box, flag: pennant };
    }
    g.ellipse(0, 12, 17, 5).fill({ color: 0x6b4526 }).stroke({ color: INK, width: 1.2 }); g.ellipse(0, 10.2, 17, 5).fill({ color: 0x94663a }).stroke({ color: INK, width: 1 });
    const man = (x: number, y: number, pike: number) => {
      g.moveTo(x + 4.2, y + 1).lineTo(x + 5.4, y - pike).stroke({ color: 0x4a3320, width: 1.3 }); g.poly([x + 5.4, y - pike - 5, x + 6.8, y - pike, x + 4, y - pike]).fill({ color: 0xcfd3d2 }).stroke({ color: INK, width: 0.6 });
      g.poly([x - 3.6, y, x - 4.4, y - 8.5, x - 2.4, y - 11, x + 2.6, y - 11, x + 4.6, y - 8.5, x + 3.6, y]).fill({ color }).stroke({ color: INK, width: 1 });
      g.poly([x + 0.6, y, x + 0.8, y - 11, x + 2.6, y - 11, x + 4.6, y - 8.5, x + 3.6, y]).fill({ color: darker(color, 0.62) });
      g.circle(x, y - 13.4, 2.7).fill({ color: 0xe6c39c }).stroke({ color: INK, width: 0.8 }); g.poly([x - 3.6, y - 13.8, x - 2.4, y - 16.6, x, y - 17.8, x + 2.4, y - 16.6, x + 3.6, y - 13.8]).fill({ color: 0xaeb4b5 }).stroke({ color: INK, width: 0.8 });
    };
    if (many) { man(-9, 7, 17); man(9, 7, 17); }
    man(-4.5, 10, 19); if (many) man(5, 11.5, 20);
    g.moveTo(-1.6, 9).lineTo(-1.6, -31).stroke({ color: INK, width: 1.8 }); g.circle(-1.6, -32, 1.8).fill({ color: 0xd9a441 }).stroke({ color: INK, width: 0.7 });
    // Fanan: rikets färg och vapen.
    const flag = new Container(), cloth = new Graphics(), field = ARMS.get(owner)?.field, texture = armsTexture(owner, () => redraw());
    const shape = (c: Graphics) => c.moveTo(0, 0).bezierCurveTo(7, -3, 13, 3, 22, 0).lineTo(22, 16).bezierCurveTo(13, 19, 7, 13, 0, 16).closePath();
    shape(cloth).fill({ color: texture && field ? parseInt(field.slice(1), 16) : color }); flag.addChild(cloth);
    if (texture) { const sprite = new Sprite(texture), k = field ? 13 / texture.height : Math.max(22 / texture.width, 17 / texture.height); sprite.anchor.set(0.5); sprite.scale.set(k); sprite.position.set(11, 8); const mask = shape(new Graphics()).fill({ color: 0xffffff }); sprite.mask = mask; flag.addChild(sprite, mask); }
    else flag.addChild(new Graphics().moveTo(11, 2.5).lineTo(11, 13).moveTo(5.5, 8).lineTo(16.5, 8).stroke({ color: 0xf6e9c9, width: 2, alpha: 0.85 }));
    flag.addChild(shape(new Graphics()).stroke({ color: INK, width: 1.2 })); flag.position.set(-1, -30);
    box.addChild(g, flag); return { body: box, flag };
  }
  /** Var pjäsen står just nu: en del av vägen mot nästa provins, efter hur många dagar som återstår. */
  function progress(f: Formation): Point {
    const from = position(f.location), next = f.route[0]; if (!next || !f.remainingDays) { longest.delete(f.id); return from; }
    const leg = `${f.location}>${next}`, seen = longest.get(f.id), days = seen?.leg === leg ? Math.max(seen.days, f.remainingDays) : f.remainingDays + 1; longest.set(f.id, { leg, days });
    const to = position(next), t = Math.min(0.94, 1 - f.remainingDays / days); return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  }
  function clash(id: string, at: Point, colorsOf: [number, number], siege: boolean, share: number, done: number, days: number) {
    let item = clashes.get(id);
    if (!item) {
      const marker = new Container(), ring = new Graphics(), left = new Graphics(), right = new Graphics(), swords = new Graphics(), puffs: Graphics[] = [];
      for (let i = 0; i < 6; i++) { const p = new Graphics().circle(0, 0, 7).fill({ color: i % 3 ? 0xd9d2c2 : 0xb9ae9c, alpha: 0.8 }); puffs.push(p); marker.addChild(p); }
      ring.circle(0, 0, 14).fill({ color: siege ? 0x5b4126 : 0x7e241b }).stroke({ color: 0xe0b765, width: 2 }).circle(0, 0, 16).stroke({ color: INK, width: 1 });
      if (siege) swords.poly([-8, 6, -8, -5, -5, -5, -5, -2, -1.5, -2, -1.5, -5, 1.5, -5, 1.5, -2, 5, -2, 5, -5, 8, -5, 8, 6]).fill({ color: 0xf3e3bd }).stroke({ color: INK, width: 0.8 });
      else for (const s of [-1, 1]) { swords.moveTo(s * 8, 8).lineTo(s * -8, -9).stroke({ color: 0xf6ead0, width: 2.6 }); swords.moveTo(s * 8.4, 2.6).lineTo(s * 2.6, 8).stroke({ color: 0xe0b765, width: 2.2 }); }
      marker.addChild(ring, swords, left, right); clashLayer.addChild(marker);
      item = { marker, left, right, swords, puffs, ring, at, siege, share, progress: done, colors: colorsOf }; clashes.set(id, item);
    }
    item.at = at; item.share = share; item.progress = done;
    item.left.clear(); item.right.clear();
    const w = 44, y = 19; item.left.rect(-w / 2 - 1, y - 1, w + 2, 7).fill({ color: INK });
    if (siege) item.left.rect(-w / 2, y, w * done, 5).fill({ color: 0xe0b765 }); else { item.left.rect(-w / 2, y, w * share, 5).fill({ color: colorsOf[0] }); item.right.rect(-w / 2 + w * share, y, w * (1 - share), 5).fill({ color: colorsOf[1] }); }
    void days;
  }
  /** Skylten med antal man; bredden följer texten. */
  function plate(p: Piece) { const w = p.label.width + 12; p.sign.clear().roundRect(-w / 2, 17, w, 15, 3).fill({ color: p.lit ? 0xffdf94 : 0xf4e7c8 }).stroke({ color: p.lit ? 0x8a2f22 : INK, width: p.lit ? 1.8 : 1.1 }); }
  const planLayer = new Graphics(); routeLayer.parent?.addChildAt(planLayer, routeLayer.parent.getChildIndex(routeLayer)); let planned: Point[] = [], planScale = 0;
  /** Streckad väg med pilspets, lika tjock på skärmen oavsett hur nära man är. */
  function trail(layer: Graphics, points: Point[], color: number, width: number) {
    const dash = 9 / scaleNow; let last: Point | null = null;
    for (let i = 1; i < points.length; i++) { const from = points[i - 1]!, to = points[i]!, dx = to[0] - from[0], dy = to[1] - from[1], len = Math.hypot(dx, dy) || 1; for (let s = 0; s < len; s += dash * 1.8) { const e = Math.min(len, s + dash); layer.moveTo(from[0] + dx * s / len, from[1] + dy * s / len).lineTo(from[0] + dx * e / len, from[1] + dy * e / len); } last = from; }
    layer.stroke({ color, width: width / scaleNow, alpha: 0.9, cap: 'round' });
    if (last) { const to = points.at(-1)!, a = Math.atan2(to[1] - last[1], to[0] - last[0]), r = 13 / scaleNow; layer.poly([to[0] + Math.cos(a) * r * 0.5, to[1] + Math.sin(a) * r * 0.5, to[0] + Math.cos(a + 2.5) * r, to[1] + Math.sin(a + 2.5) * r, to[0] + Math.cos(a - 2.5) * r, to[1] + Math.sin(a - 2.5) * r]).fill({ color, alpha: 0.95 }); }
  }
  function drawPlan() { planLayer.clear(); planScale = scaleNow; if (planned.length > 1) { trail(planLayer, planned, 0xf6e4b4, 6); trail(planLayer, planned, 0x8a2f22, 3.4); } }
  let trails: { points: Point[]; own: boolean }[] = [], trailScale = 0;
  function drawTrails() { routeLayer.clear(); trailScale = scaleNow; for (const r of trails) trail(routeLayer, r.points, r.own ? 0x8a2f22 : 0x3a2614, 3); }
  let redraw = () => {};
  const related = (owner: string) => owner === player || Boolean(player && state?.hostilities.some((pair) => pair.includes(player!) && pair.includes(owner)));

  const api = {
    update(next: MilitaryState | null, nextNavigation: Navigation, selected: string | null, nextPlayer: string | null) {
      state = next; navigation = nextNavigation; active = selected; player = nextPlayer; trails = [];
      const groups = new Map<string, { ids: string[]; owner: string; kind: 'army' | 'fleet'; total: number; ships: number; at: Point; moving: boolean }>();
      if (state) for (const f of Object.values(state.formations).sort((a, b) => a.id.localeCompare(b.id))) {
        if (f.embarkedOn) continue;
        const moving = Boolean(f.route.length && f.remainingDays), key = moving || f.id === active ? `f:${f.id}` : `${f.kind}:${f.owner}:${f.location}`;
        const g = groups.get(key) ?? { ids: [], owner: f.owner, kind: f.kind, total: 0, ships: 0, at: progress(f), moving };
        g.ids.push(f.id); g.total += size(f); g.ships += f.units.filter((u) => u.strength > 0).length; groups.set(key, g);
        if (f.route.length && (f.id === active || f.owner === player)) {
          trails.push({ points: [g.at, ...f.route.map(position)], own: f.owner === player });
        }
      }
      // En pjäs som just börjat gå ärver platsen från traven den lämnade, så att den aldrig hoppar.
      for (const [key, g] of groups) {
        const color = colors.get(g.owner) ?? 0x8a7a5c, many = g.kind === 'army' && g.total > 1500, lit = g.ids.includes(active ?? ''), styleKey = `${g.kind}:${color}:${many}:${armsTextures.get(g.owner) ? armsRevision : 0}:${lit}`;
        const text = g.kind === 'army' ? g.total.toLocaleString(locale()) : String(g.ships);
        let p = pieces.get(key);
        if (!p) {
          const marker = new Container(), label = new Text({ text, style: { fontFamily: SERIF, fontSize: 12, fontWeight: '700', fill: '#2b1a0c' } }), count = new Text({ text: '', style: { fontFamily: SERIF, fontSize: 10, fontWeight: '700', fill: '#fff3d6' } });
          label.resolution = count.resolution = 3; label.anchor.set(0.5, 0.5); count.anchor.set(0.5); const start = [...pieces.values()].find((q) => q.ids.some((id) => g.ids.includes(id)))?.at ?? g.at;
          p = { key, marker, flag: null, label, count, body: new Container(), styleKey: '', ids: g.ids, owner: g.owner, kind: g.kind, at: [...start], target: g.at, step: Math.random() * 6, shown: true, total: 0, own: '', badge: '', sign: new Graphics(), lit: false }; pieceLayer.addChild(marker); pieces.set(key, p);
        }
        p.ids = g.ids; p.target = g.at; p.total = g.kind === 'army' ? g.total : g.ships; p.own = text;
        const badge = g.ids.length > 1 ? String(g.ids.length) : '';
        p.badge = badge;
        if (p.styleKey !== styleKey || p.label.text !== text || p.count.text !== badge) {
          for (const child of p.marker.removeChildren()) if (child !== p.label && child !== p.count) child.destroy({ children: true });
          const made = body(g.kind, color, g.owner, many); p.body = made.body; p.flag = made.flag; p.label.text = text; p.count.text = badge; p.styleKey = styleKey;
          p.label.position.set(0, 24.6); p.sign = new Graphics(); p.lit = lit; plate(p);
          p.marker.addChild(p.body, p.sign, p.label); if (badge) { p.count.position.set(17, 11); p.marker.addChild(new Graphics().circle(17, 11, 7).fill({ color: 0x7e241b }).stroke({ color: 0xe0b765, width: 1.2 }), p.count); }
        }
      }
      for (const [key, p] of pieces) if (!groups.has(key)) { p.marker.destroy({ children: true }); pieces.delete(key); }
      drawTrails();
      const seen = new Set<string>();
      if (state) {
        const total = (owner: string, location: string, kind: string) => Object.values(state!.formations).filter((f) => f.location === location && f.kind === kind && f.owner === owner).reduce((n, f) => n + size(f), 0);
        for (const b of Object.values(state.battles)) { const a = total(b.attacker, b.location, b.kind), d = total(b.defender, b.location, b.kind); seen.add(b.id); clash(b.id, position(b.location), [colors.get(b.attacker) ?? 0xa04030, colors.get(b.defender) ?? 0x406080], false, Math.max(0.05, Math.min(0.95, a / Math.max(1, a + d))), 0, b.days); }
        for (const [id, s] of Object.entries(state.sieges)) { const key = `s:${id}`; seen.add(key); clash(key, position(id), [colors.get(s.attacker) ?? 0xa04030, colors.get(s.defender) ?? 0x406080], true, 0.5, Math.min(1, s.progress / 100), s.days); }
      }
      for (const [id, c] of clashes) if (!seen.has(id)) { c.marker.destroy({ children: true }); clashes.delete(id); }
      const remaining = new Set(forts.keys()); fortMarkers = [];
      if (state) for (const [id, fort] of Object.entries(state.forts)) if (fort.level) {
        remaining.delete(id); const occupied = fort.garrison > 0; let item = forts.get(id);
        if (item && item.occupied !== occupied) { item.marker.destroy({ children: true }); forts.delete(id); item = undefined; }
        if (!item) { const marker = new Container(); marker.addChild(new Graphics().poly([-7, 6, -7, -5, -4, -5, -4, -2, -1, -2, -1, -5, 2, -5, 2, -2, 5, -2, 5, -5, 8, -5, 8, 6]).fill({ color: occupied ? 0xb8925a : 0x807764 }).stroke({ color: INK, width: 1 })); fortLayer.addChild(marker); item = { marker, occupied }; forts.set(id, item); }
        item.marker.position.set(...position(id)); fortMarkers.push(item.marker);
      }
      for (const id of remaining) { forts.get(id)!.marker.destroy({ children: true }); forts.delete(id); }
    },
    layout(scale: number, labelScale: number, mode: string, detail: string, relativeZoom: number) {
      overview = relativeZoom < 3 && mode !== 'military'; scaleNow = scale; unit = labelScale * Math.max(0.72, Math.min(1.3, 0.5 + relativeZoom * 0.12));
      if (scale !== trailScale) drawTrails(); if (scale !== planScale) drawPlan();
      fortsVisible = detail === 'detail' || mode === 'military';
      for (const marker of fortMarkers) marker.scale.set(labelScale);
      for (const p of pieces.values()) { p.shown = related(p.owner) || !overview || p.ids.includes(active ?? ''); }
      // På avstånd står grannar i samma rike ihop: den största pjäsen visar hur många de är tillsammans.
      const near = 40 / scale, leaders: Piece[] = [], sums = new Map<Piece, number>();
      for (const p of [...pieces.values()].filter((q) => q.shown).sort((a, b) => Number(b.ids.includes(active ?? '')) - Number(a.ids.includes(active ?? '')) || b.total - a.total || a.key.localeCompare(b.key))) {
        const lead = p.ids.includes(active ?? '') ? undefined : leaders.find((q) => q.owner === p.owner && q.kind === p.kind && !q.ids.includes(active ?? '') && Math.hypot(q.target[0] - p.target[0], q.target[1] - p.target[1]) < near);
        if (lead) { p.shown = false; sums.set(lead, sums.get(lead)! + p.total); } else { leaders.push(p); sums.set(p, p.total); }
      }
      for (const [p, sum] of sums) { const text = sum === p.total ? p.own : sum.toLocaleString(locale()); if (p.label.text !== text) { p.label.text = text; plate(p); } }
      for (const p of pieces.values()) p.marker.visible = p.shown;
      for (const c of clashes.values()) c.marker.scale.set(unit);
      api.animate(0, performance.now() / 1000);
    },
    setPlan(points: Point[]) { planned = points; drawPlan(); },
    /** Egna och fiendens pjäser visas alltid; de tar plats så att ortnamn flyttar sig, men göms aldrig själva. */
    candidates(candidates: LabelCandidate[], _text: Map<string, Text>, symbolById: Map<string, Container>, scale: number, x: number, y: number) {
      for (const p of pieces.values()) if (p.shown) candidates.push({ id: `force:${p.key}`, rect: { x: p.target[0] * scale + x - 18, y: p.target[1] * scale + y - 34, width: 40, height: 66 }, priority: related(p.owner) ? 220 : 180 });
      for (const [k, marker] of fortMarkers.entries()) { marker.visible = false; if (fortsVisible) { const id = `fort:${k}`; candidates.push({ id, rect: { x: marker.x * scale + x - 9, y: marker.y * scale + y - 8, width: 19, height: 18 }, priority: 65 }); symbolById.set(id, marker); } }
    },
    reveal(visible: Set<string>) { for (const p of pieces.values()) p.marker.visible = p.shown && (related(p.owner) || visible.has(`force:${p.key}`)); },
    /** En bildruta: pjäserna glider mot sina platser, fanorna fladdrar och röken stiger. */
    animate(dt: number, time: number) {
      const k = dt ? 1 - Math.exp(-dt * 4) : 0;
      for (const p of pieces.values()) {
        const dx = p.target[0] - p.at[0], dy = p.target[1] - p.at[1], walking = Math.hypot(dx, dy) * scaleNow > 0.6;
        p.at[0] += dx * k; p.at[1] += dy * k; if (walking) p.step += dt * 11;
        // Pjäser i strid ställer sig på var sin sida om slagfältet.
        let side = 0; for (const c of clashes.values()) if (!c.siege && Math.hypot(c.at[0] - p.target[0], c.at[1] - p.target[1]) < 1) side = c.colors[0] === colors.get(p.owner) ? -40 : 40;
        p.marker.position.set(p.at[0] + side * unit, p.at[1] - (walking ? Math.abs(Math.sin(p.step)) * 2.2 * unit : 0)); p.marker.scale.set(unit); p.marker.zIndex = p.at[1];
        if (p.flag && p.kind === 'army') { p.flag.skew.y = Math.sin(time * 2.6 + p.step) * 0.07; p.flag.scale.x = 1 + Math.sin(time * 3.7 + p.step) * 0.045; } else if (p.kind === 'fleet') p.body.rotation = Math.sin(time * 1.3 + p.step) * 0.045;
      }
      for (const c of clashes.values()) {
        c.marker.position.set(c.at[0], c.at[1] - 4 * unit); const beat = Math.sin(time * 5); if (!c.siege) { c.swords.rotation = beat * 0.1; c.ring.scale.set(1 + Math.max(0, beat) * 0.06); }
        c.puffs.forEach((p, i) => { const t = (time * 0.42 + i / 6) % 1, a = i * 2.4; p.position.set(Math.cos(a) * 17 + t * 9, Math.sin(a) * 6 - t * 26); p.scale.set(0.35 + t * 1.25); p.alpha = Math.sin(t * Math.PI) * 0.72; });
      }
      return pieces.size > 0;
    },
    at(point: Point, scale: number, x: number, y: number): string | null {
      const hit = [...pieces.values()].reverse().find((p) => p.shown && p.marker.visible && Math.abs(point[0] - (p.marker.x * scale + x)) < 20 && Math.abs(point[1] - (p.marker.y * scale + y)) < 30);
      if (!hit) return null; const at = hit.ids.indexOf(active ?? ''); return hit.ids[(at + 1) % hit.ids.length]!;
    },
  };
  redraw = () => { api.update(state, navigation, active, player); onRedraw?.(); };
  return api;
}
