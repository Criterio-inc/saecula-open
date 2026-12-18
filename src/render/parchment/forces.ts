// Arméer, flottor och fästningar som pjäser på kartbordet. Logiken för urval och placering kommer från den äldre
// atlasen; utseendet är stil B: sköld i rikets färg för arméer, skepp med vimpel för flottor.
import { Assets, Container, Graphics, Sprite, Text, type Texture } from 'pixi.js';
import heraldry from '../../../data/heraldry.json';
import type { MilitaryState, Navigation } from '../../data/militarySchema';
import type { AtlasMap } from '../../data/mapSchema';
import type { CountryRecord } from '../../data/countrySchema';
import type { Locale } from '../../data/schema';
import type { Point } from '../../sim/geometry';
import type { LabelCandidate } from '../labelLayout';

interface Marker { id: string; marker: Container; label: Text; position: Point; offset: number; styleKey: string }
const INK = 0x3f2a16;
// Riksvapen på arméernas sköldar (fas 6). Bilderna laddas första gången de behövs.
const ARMS = new Map(heraldry.realms.map((r) => [r.countryId, r]));
const armsTextures = new Map<string, Texture | null>();
let armsRevision = 0;
function armsTexture(countryId: string, loaded: () => void): Texture | null {
  if (armsTextures.has(countryId)) return armsTextures.get(countryId)!;
  const arms = ARMS.get(countryId);
  armsTextures.set(countryId, null);
  if (arms) void Assets.load<Texture>({ src: `${import.meta.env.BASE_URL}art/${arms.file}`, data: { resolution: 3 } })
    .then((texture) => { armsTextures.set(countryId, texture); armsRevision++; loaded(); }).catch(() => undefined);
  return null;
}
const shieldPath = (g: Graphics) => g.moveTo(-9, -10).lineTo(9, -10).lineTo(9, 1).quadraticCurveTo(9, 9, 0, 12).quadraticCurveTo(-9, 9, -9, 1).closePath();

export function createForces(forceLayer: Container, fortLayer: Container, routeLayer: Graphics, map: AtlasMap, countries: CountryRecord[], locale: () => Locale, onRedraw?: () => void) {
  const centers = new Map(map.provinces.map((p) => [p.id, p.center]));
  let markers: Marker[] = [];
  let state: MilitaryState | null = null, navigation: Navigation = {}, active: string | null = null, player: string | null = null;
  const forts = new Map<string, { marker: Container; occupied: boolean }>();
  let fortMarkers: Container[] = [];
  let fortsVisible = false, overview = true;
  const position = (id: string): Point => navigation[id]?.center ?? centers.get(id) ?? [0, 0];

  let redraw = () => {};
  function token(kind: 'army' | 'fleet', color: number, owner: string, selected: boolean): Container {
    const g = new Graphics();
    const texture = kind === 'army' && !selected ? armsTexture(owner, () => redraw()) : null;
    if (texture) {
      // Vapnet i skölden: fältfärg under, vapnet maskat till sköldens form och en tuschad kant ovanpå.
      const field = ARMS.get(owner)?.field, box = new Container();
      box.addChild(shieldPath(new Graphics()).fill({ color: field ? parseInt(field.slice(1), 16) : 0xf1e5c8 }));
      const sprite = new Sprite(texture), scale = Math.max(19 / texture.width, 23 / texture.height) * (field ? 0.8 : 1);
      sprite.anchor.set(0.5); sprite.scale.set(scale); sprite.position.set(0, field ? -0.5 : 1);
      const mask = shieldPath(new Graphics()).fill({ color: 0xffffff });
      sprite.mask = mask; box.addChild(sprite, mask, shieldPath(new Graphics()).stroke({ color: INK, width: 1.6 }));
      return box;
    }
    if (kind === 'army') {
      shieldPath(g).fill({ color }).stroke({ color: INK, width: 1.6 });
      g.moveTo(-5, -5).lineTo(5, 5).moveTo(5, -5).lineTo(-5, 5).stroke({ color: 0xf2e6c8, width: 1.4, alpha: 0.9 });
    } else {
      g.moveTo(-11, 1).lineTo(11, 1).lineTo(7, 8).lineTo(-7, 8).closePath().fill({ color }).stroke({ color: INK, width: 1.5 });
      g.moveTo(0, 1).lineTo(0, -12).stroke({ color: INK, width: 1.4 });
      g.moveTo(0, -12).lineTo(8, -9).lineTo(0, -6).closePath().fill({ color }).stroke({ color: INK, width: 1 });
    }
    return g;
  }

  const api = {
    update(next: MilitaryState | null, nextNavigation: Navigation, selected: string | null, nextPlayer: string | null) {
      state = next; navigation = nextNavigation; active = selected; player = nextPlayer;
      // Ögonblicksbilderna är nya varje dag; befintliga pjäser och deras texter återanvänds.
      const previous = new Map(markers.map((m) => [m.id, m])); markers = []; routeLayer.clear();
      if (state) {
        const offsets = new Map<string, number>();
        for (const formation of Object.values(state.formations).sort((a, b) => a.id.localeCompare(b.id))) {
          if (formation.embarkedOn) continue;
          const point = position(formation.location);
          const color = formation.id === active ? 0xf4d28d : parseInt(countries.find((c) => c.id === formation.owner)?.color.slice(1) ?? 'b5c3b5', 16);
          const styleKey = `${formation.kind}:${color}:${armsTextures.get(formation.owner) ? armsRevision : 0}`;
          const total = formation.units.reduce((sum, u) => sum + u.strength, 0);
          const text = formation.kind === 'army' ? total.toLocaleString(locale()) : `${formation.units.filter((u) => u.strength > 0).length}`;
          let item = previous.get(formation.id); previous.delete(formation.id);
          if (!item) {
            const marker = new Container();
            const label = new Text({ text, style: { fontFamily: '"Iowan Old Style", Palatino, Georgia, serif', fontSize: 11, fontWeight: '600', fill: '#2b1d10', stroke: { color: '#f1e5c8', width: 3 } } });
            label.resolution = 2; label.anchor.set(0.5, 0); label.position.set(0, 13); marker.addChild(label); forceLayer.addChild(marker);
            item = { id: formation.id, marker, label, position: point, offset: 0, styleKey: '' };
          }
          if (item.styleKey !== styleKey) { if (item.marker.children.length > 1) item.marker.removeChildAt(0).destroy({ children: true }); item.marker.addChildAt(token(formation.kind, color, formation.owner, formation.id === active), 0); item.styleKey = styleKey; }
          if (item.label.text !== text) item.label.text = text;
          item.position = point; item.offset = offsets.get(formation.location) ?? 0;
          offsets.set(formation.location, item.offset + Math.max(30, item.label.width + 12));
          markers.push(item);
          if (formation.id === active && formation.route.length) {
            routeLayer.moveTo(...point); for (const id of formation.route) routeLayer.lineTo(...position(id));
            routeLayer.stroke({ color: 0x8a2f22, pixelLine: true, alpha: 0.9 });
          }
        }
      }
      for (const item of previous.values()) item.marker.destroy({ children: true });
      const remaining = new Set(forts.keys()); fortMarkers = [];
      if (state) for (const [id, fort] of Object.entries(state.forts)) if (fort.level) {
        remaining.delete(id);
        const occupied = fort.garrison > 0;
        let item = forts.get(id);
        if (item && item.occupied !== occupied) { item.marker.destroy({ children: true }); forts.delete(id); item = undefined; }
        if (!item) {
          const marker = new Container();
          marker.addChild(new Graphics().poly([-7, 6, -7, -5, -4, -5, -4, -2, -1, -2, -1, -5, 2, -5, 2, -2, 5, -2, 5, -5, 8, -5, 8, 6]).fill({ color: occupied ? 0xb8925a : 0x807764 }).stroke({ color: INK, width: 1 }));
          fortLayer.addChild(marker); item = { marker, occupied }; forts.set(id, item);
        }
        item.marker.position.set(...position(id)); fortMarkers.push(item.marker);
      }
      for (const id of remaining) { forts.get(id)!.marker.destroy({ children: true }); forts.delete(id); }
    },
    layout(scale: number, labelScale: number, mode: string, detail: string, relativeZoom: number) {
      overview = relativeZoom < 3 && mode !== 'military';
      for (const item of markers) { item.marker.scale.set(labelScale); item.marker.position.set(item.position[0] + item.offset / scale, item.position[1]); }
      fortsVisible = detail === 'detail' || mode === 'military';
      for (const marker of fortMarkers) marker.scale.set(labelScale);
    },
    candidates(candidates: LabelCandidate[], textById: Map<string, Text>, symbolById: Map<string, Container>, scale: number, x: number, y: number) {
      for (const item of markers) {
        item.marker.visible = false;
        const force = state?.formations[item.id];
        const related = force && (force.owner === player || (player && state?.hostilities.some((pair) => pair.includes(player!) && pair.includes(force.owner))));
        // På översiktsnivå syns spelarens och fiendens styrkor; övriga när man zoomar in.
        if (item.id !== active && !related && overview) continue;
        const box = item.label.getLocalBounds(), id = `force:${item.id}`;
        candidates.push({ id, rect: { x: item.position[0] * scale + x + item.offset - 12, y: item.position[1] * scale + y - 12, width: Math.max(24, box.width + 4), height: 34 }, priority: item.id === active ? 220 : related ? 195 : 180 });
        textById.set(id, item.label);
      }
      for (const [k, marker] of fortMarkers.entries()) {
        marker.visible = false;
        if (fortsVisible) { const id = `fort:${k}`; candidates.push({ id, rect: { x: marker.x * scale + x - 9, y: marker.y * scale + y - 8, width: 19, height: 18 }, priority: 65 }); symbolById.set(id, marker); }
      }
    },
    reveal(visible: Set<string>) { for (const item of markers) item.marker.visible = visible.has(`force:${item.id}`); },
    at(point: Point, scale: number, x: number, y: number): string | null {
      const hit = [...markers].reverse().find((item) => item.marker.visible && Math.hypot(point[0] - (item.position[0] * scale + x + item.offset), point[1] - (item.position[1] * scale + y)) < 14);
      return hit?.id ?? null;
    },
  };
  redraw = () => { api.update(state, navigation, active, player); onRedraw?.(); };
  return api;
}
