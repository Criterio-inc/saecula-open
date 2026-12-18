// Kartbordet i stil B (fas 3). Samma gränssnitt som den äldre atlasen (AtlasController), men grundytan är en
// bakad pergamentkarta där rikena målas i grafikkortet, gränserna ritas skarpt och riksnamnen följer rikets form.
import type { MilitaryState, Navigation } from '../data/militarySchema';
import { Application, Container, Graphics, Text, type WebGLRenderer } from 'pixi.js';
import type { AtlasMap, Province } from '../data/mapSchema';
import type { Locale } from '../data/schema';
import type { Point } from '../sim/geometry';
import { multiArea } from '../sim/geometry';
import { provinceColor, type MapMode } from './mapModes';
import { realmBorders } from './borders';
import type { CountryRecord } from '../data/countrySchema';
import { mapDetailLevel, provinceMapName, placeLabels, shortMapName, type LabelCandidate } from './labelLayout';
import type { AtlasController } from './atlasMap';
import { loadParchment } from './parchment/assets';
import { createGlaze } from './parchment/glaze';
import { buildRealmLabels, type RealmLabel } from './parchment/realmLabels';
import { createForces } from './parchment/forces';

interface Callbacks { select: (id: string | null) => void; hover: (id: string | null) => void; camera: (zoom: number) => void; selectFormation: (id: string) => void }
const INK = 0x4a321c;

export async function createParchmentMap(host: HTMLElement, map: AtlasMap, callbacks: Callbacks, countries: CountryRecord[] = []): Promise<AtlasController> {
  const assets = await loadParchment();
  const app = new Application<WebGLRenderer>();
  await app.init({ preference: 'webgl', background: '#2b2116', antialias: true, resolution: Math.min(window.devicePixelRatio || 1, 2), autoDensity: true, width: Math.max(host.clientWidth, 1), height: Math.max(host.clientHeight, 1), autoStart: false });
  host.appendChild(app.canvas);
  app.canvas.dataset.renderer = 'webgl';

  const meta = assets.meta;
  const frame = { x0: meta.x0, y0: meta.y0, x1: meta.x0 + meta.width * meta.cell, y1: meta.y0 + meta.height * meta.cell };
  const bounds: [number, number, number, number] = [frame.x0, frame.y0, frame.x1, frame.y1];
  const provinceIndex = new Map(meta.provinces.map((id, k) => [id, k + 1]));
  const provinceById = new Map(map.provinces.map((p) => [p.id, p]));
  const countryIndex = new Map(countries.map((c, k) => [c.id, k + 1]));
  const countryColor = new Map(countries.map((c) => [c.id, parseInt(c.color.slice(1), 16)]));

  const world = new Container(); app.stage.addChild(world);
  const glaze = createGlaze(frame, assets.textures, meta.distanceScale);
  const rivers = new Graphics(), outlines = new Graphics(), boundaries = new Graphics(), highlight = new Graphics();
  const realmLayer = new Container(), labels = new Container(), markers = new Container(), fortLayer = new Container();
  const routeLayer = new Graphics(), tradeRouteLayer = new Graphics(), forceLayer = new Container(), goalLayer = new Container();
  world.addChild(glaze.mesh, rivers, outlines, boundaries, realmLayer, labels, markers, goalLayer, fortLayer, routeLayer, tradeRouteLayer, forceLayer, highlight);
  for (const line of map.rivers) { rivers.moveTo(line[0]![0], line[0]![1]); for (const p of line.slice(1)) rivers.lineTo(p[0], p[1]); }
  rivers.stroke({ color: 0x50626b, pixelLine: true, alpha: 0.55 });
  for (const p of map.provinces) if (p.kind === 'land') for (const polygon of p.geometry) for (const ring of polygon) outlines.poly(ring.flat());
  outlines.stroke({ color: 0x6a4b2c, pixelLine: true, alpha: 0.35 });

  let scale = 1, fitScale = 1, x = 0, y = 0;
  let viewportWidth = Math.max(host.clientWidth, 1), viewportHeight = Math.max(host.clientHeight, 1);
  let mode: MapMode = 'political', selected: string | null = null, hovered: string | null = null;
  let ownership: Record<string, string | null> = {}, locale: Locale = 'sv';
  let disposed = false, animation = 0, pendingRender = 0, reducedMotion = false;
  let realmLabels: RealmLabel[] = [];
  let provinceLabels: { label: Text; id: string; area: number }[] = [];
  let markerLabels: { label: Text; marker: Container; countryId: string }[] = [];
  let uiExclusions: { x: number; y: number; width: number; height: number }[] = [];
  const forces = createForces(forceLayer, fortLayer, routeLayer, map, countries, () => locale, () => drawFrame());

  function render() { if (disposed || pendingRender) return; pendingRender = requestAnimationFrame(() => { pendingRender = 0; drawFrame(); }); }
  /** Håller kartbladet i bild: man kan inte panorera ut i tomrummet bortom spelplanen. */
  function clamp() {
    const w = (bounds[2] - bounds[0]) * scale, h = (bounds[3] - bounds[1]) * scale;
    // Sidled får kartan glida in under lådorna (ungefär en tredjedel av fönstret), höjdled aldrig ut i tomrummet.
    const slackX = viewportWidth * 0.32;
    x = w + 2 * slackX <= viewportWidth ? (viewportWidth - w) / 2 - bounds[0] * scale : Math.min(slackX - bounds[0] * scale, Math.max(viewportWidth - slackX - bounds[2] * scale, x));
    y = h <= viewportHeight ? (viewportHeight - h) / 2 - bounds[1] * scale : Math.min(-bounds[1] * scale, Math.max(viewportHeight - bounds[3] * scale, y));
  }
  function drawFrame() {
    if (disposed) return;
    if (pendingRender) { cancelAnimationFrame(pendingRender); pendingRender = 0; }
    clamp();
    world.position.set(x, y); world.scale.set(scale);
    const relativeZoom = scale / fitScale, detail = mapDetailLevel(relativeZoom);
    host.dataset.detailLevel = detail;
    outlines.alpha = detail === 'overview' ? 0.12 : detail === 'regional' ? 0.4 : 0.8;
    rivers.alpha = detail === 'overview' ? 0.45 : 0.9;
    const labelScale = 1 / Math.max(scale, 0.001);
    for (const child of markers.children) child.scale.set(labelScale);
    for (const child of goalLayer.children) child.scale.set(labelScale);
    forces.layout(scale, labelScale, mode, detail, relativeZoom);
    // Riksnamnen följer kartans skala; de som blir för små eller för stora på skärmen döljs.
    for (const realm of realmLabels) { const px = realm.size * scale; realm.container.visible = px >= 9 && (px <= 90 || detail !== 'detail'); }
    labels.visible = detail === 'detail' || Boolean(selected || hovered);
    markers.visible = detail !== 'overview';
    const candidates: LabelCandidate[] = [], textById = new Map<string, Text>(), symbolById = new Map<string, Container>();
    const candidate = (id: string, label: Text, px: number, py: number, priority: number) => {
      const box = label.getLocalBounds();
      candidates.push({ id, rect: { x: px + box.x, y: py + box.y, width: box.width, height: box.height }, priority }); textById.set(id, label); label.visible = false;
    };
    for (const { label, id, area } of provinceLabels) {
      label.scale.set(labelScale); label.visible = false;
      if (labels.visible && (id === selected || id === hovered || detail === 'detail' && Math.sqrt(area) * scale > 120)) candidate(`province:${id}`, label, label.x * scale + x, label.y * scale + y, id === selected ? 170 : id === hovered ? 160 : 30);
    }
    for (const { label, marker, countryId } of markerLabels) {
      label.visible = false; marker.visible = false;
      if (markers.visible) {
        const box = label.getLocalBounds(), id = `capital:${countryId}`;
        candidates.push({ id, rect: { x: marker.x * scale + x - 6, y: marker.y * scale + y - 7, width: box.width + 16, height: Math.max(15, box.height + 3) }, priority: 90 });
        textById.set(id, label); symbolById.set(id, marker);
      }
    }
    forces.candidates(candidates, textById, symbolById, scale, x, y);
    const visible = placeLabels(candidates, { x: 14, y: 14, width: Math.max(0, host.clientWidth - 28), height: Math.max(0, host.clientHeight - 28) }, uiExclusions);
    for (const id of visible) { const text = textById.get(id); if (text) text.visible = true; const symbol = symbolById.get(id); if (symbol) symbol.visible = true; }
    forces.reveal(visible);
    host.dataset.visibleLabels = String(visible.size);
    host.dataset.labelLayout = JSON.stringify(candidates.filter((item) => visible.has(item.id)).map((item) => ({ id: item.id, rect: item.rect })));
    host.dataset.exclusionLayout = JSON.stringify(uiExclusions);
    app.render();
    callbacks.camera(Math.round(relativeZoom * 100));
  }
  function fit() { return Math.min(viewportWidth / (bounds[2] - bounds[0]), viewportHeight / (bounds[3] - bounds[1])) * 0.96; }
  function reset() {
    if (animation) cancelAnimationFrame(animation);
    animation = 0; viewportWidth = Math.max(host.clientWidth, 1); viewportHeight = Math.max(host.clientHeight, 1);
    fitScale = fit(); scale = fitScale;
    x = viewportWidth / 2 - (bounds[0] + bounds[2]) / 2 * scale; y = viewportHeight / 2 - (bounds[1] + bounds[3]) / 2 * scale;
    render();
  }
  function resizeViewport() {
    const width = Math.max(host.clientWidth, 1), height = Math.max(host.clientHeight, 1);
    if (width === viewportWidth && height === viewportHeight) return;
    if (animation) cancelAnimationFrame(animation); animation = 0;
    const relativeZoom = scale / fitScale, centerX = (viewportWidth / 2 - x) / scale, centerY = (viewportHeight / 2 - y) / scale;
    app.renderer.resize(width, height); viewportWidth = width; viewportHeight = height;
    fitScale = fit(); scale = fitScale * relativeZoom; x = width / 2 - centerX * scale; y = height / 2 - centerY * scale; render();
  }
  function zoomAt(factor: number, anchor: Point, animate = true) {
    if (animation) cancelAnimationFrame(animation);
    const startScale = scale, startX = x, startY = y;
    const targetScale = Math.max(fitScale * 0.75, Math.min(fitScale * 10, scale * factor)), ratio = targetScale / scale;
    const targetX = anchor[0] - (anchor[0] - x) * ratio, targetY = anchor[1] - (anchor[1] - y) * ratio;
    if (reducedMotion || !animate) { scale = targetScale; x = targetX; y = targetY; animation = 0; render(); return; }
    const started = performance.now();
    const step = (now: number) => {
      if (disposed) return;
      const fraction = Math.min(1, (now - started) / 130), eased = 1 - (1 - fraction) ** 3;
      scale = startScale + (targetScale - startScale) * eased; x = startX + (targetX - startX) * eased; y = startY + (targetY - startY) * eased;
      drawFrame();
      animation = fraction < 1 ? requestAnimationFrame(step) : 0;
    };
    animation = requestAnimationFrame(step);
  }
  /** Träff via provinsrastret: en uppslagning i stället för att söka genom polygoner. */
  function hit(point: Point): string | null {
    const wx = (point[0] - x) / scale, wy = (point[1] - y) / scale;
    const px = Math.floor((wx - meta.x0) / meta.cell), py = Math.floor((wy - meta.y0) / meta.cell);
    if (px < 0 || py < 0 || px >= meta.width || py >= meta.height) return null;
    const id = assets.ids[py * meta.width + px]!;
    return id ? meta.provinces[id - 1] ?? null : null;
  }
  const local = (event: PointerEvent | WheelEvent): Point => { const rect = host.getBoundingClientRect(); return [event.clientX - rect.left, event.clientY - rect.top]; };
  let drag: { pointerId: number; initial: Point; previous: Point; moved: boolean } | null = null;
  function down(event: PointerEvent) {
    if (event.button !== 0) return;
    if (animation) cancelAnimationFrame(animation);
    const point = local(event); drag = { pointerId: event.pointerId, initial: point, previous: point, moved: false };
    host.setPointerCapture(event.pointerId); host.style.cursor = 'grabbing';
  }
  function move(event: PointerEvent) {
    const point = local(event);
    if (drag?.pointerId === event.pointerId) {
      x += point[0] - drag.previous[0]; y += point[1] - drag.previous[1]; drag.previous = point;
      if (Math.hypot(point[0] - drag.initial[0], point[1] - drag.initial[1]) > 4) drag.moved = true;
      render(); return;
    }
    const next = hit(point);
    if (next !== hovered) { hovered = next; callbacks.hover(next); glaze.setSelection(index(selected), index(hovered)); render(); }
  }
  function up(event: PointerEvent) {
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved) { const point = local(event), force = forces.at(point, scale, x, y); if (force) callbacks.selectFormation(force); else callbacks.select(hit(point)); }
    if (host.hasPointerCapture(event.pointerId)) host.releasePointerCapture(event.pointerId);
    drag = null; host.style.cursor = 'grab';
  }
  const cancel = () => { drag = null; host.style.cursor = 'grab'; };
  const leave = () => { if (!drag) { hovered = null; callbacks.hover(null); glaze.setSelection(index(selected), -1); render(); } };
  // Styrplatta: två fingrar panorerar, nyp (ctrlKey) zoomar. Mushjul utan ctrl men med stora steg zoomar också.
  function wheel(event: WheelEvent) {
    event.preventDefault();
    const trackpadPan = !event.ctrlKey && event.deltaMode === 0 && Math.abs(event.deltaY) < 50 && (event.deltaX !== 0 || !Number.isInteger(event.deltaY));
    if (trackpadPan) { x -= event.deltaX; y -= event.deltaY; render(); return; }
    zoomAt(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015)), local(event), !event.ctrlKey);
  }
  host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move); host.addEventListener('pointerup', up);
  host.addEventListener('pointercancel', cancel); host.addEventListener('pointerleave', leave); host.addEventListener('wheel', wheel, { passive: false });
  const observer = new ResizeObserver(() => { if (!disposed) resizeViewport(); });
  observer.observe(host);
  const index = (id: string | null) => (id ? provinceIndex.get(id) ?? -1 : -1);

  function colorTable(values: Map<string, Province>) {
    const colorKeys = new Map<number, number>();
    const colors: (number | null)[] = [], keys: number[] = [];
    for (const id of meta.provinces) {
      const province = provinceById.get(id);
      if (!province || province.kind === 'sea') { colors.push(null); keys.push(0); continue; }
      const owner = ownership[id] ?? null;
      if (mode === 'political') { colors.push(owner ? countryColor.get(owner) ?? null : null); keys.push(owner ? countryIndex.get(owner) ?? 0 : 0); continue; }
      const color = provinceColor(values.get(id) ?? province, mode, owner);
      let key = colorKeys.get(color); if (key === undefined) { key = colorKeys.size + 1; colorKeys.set(color, key); }
      colors.push(color); keys.push(key);
    }
    glaze.setTable(colors, keys);
  }
  function update(nextMode: MapMode, nextOwnership: Record<string, string | null>, nextSelected: string | null, nextLocale: Locale, provinceData?: Province[]) {
    if (disposed) return;
    const ownershipChanged = ownership !== nextOwnership, localeChanged = locale !== nextLocale || provinceLabels.length === 0;
    mode = nextMode; ownership = nextOwnership; selected = nextSelected; locale = nextLocale;
    colorTable(new Map(provinceData?.map((p) => [p.id, p])));
    glaze.setSelection(index(selected), index(hovered));
    if (ownershipChanged) {
      boundaries.clear();
      for (const [a, b] of realmBorders(map.provinces, ownership)) boundaries.moveTo(a[0], a[1]).lineTo(b[0], b[1]);
      boundaries.stroke({ color: INK, pixelLine: true, alpha: 0.85 });
    }
    if (ownershipChanged || localeChanged) {
      for (const realm of realmLabels) realm.container.destroy({ children: true });
      const names = new Map(countries.map((c) => [c.id, c.name[locale]]));
      realmLabels = buildRealmLabels(assets, (k) => ownership[meta.provinces[k]!] ?? null, names);
      for (const realm of realmLabels) realmLayer.addChild(realm.container);
      for (const child of markers.removeChildren()) child.destroy({ children: true });
      markerLabels = [];
      for (const capital of map.capitals) if (ownership[capital.provinceId] === capital.countryId) {
        const marker = new Container(); marker.position.set(...(provinceById.get(capital.provinceId)?.center ?? capital.position));
        const icon = new Graphics().circle(0, 0, 3.4).fill({ color: 0x8a2f22 }).stroke({ color: 0x3f2a16, width: 1 }).circle(0, 0, 6).stroke({ color: 0x3f2a16, width: 0.8 });
        const label = new Text({ text: shortMapName(capital.name[locale]), style: { fontFamily: '"Iowan Old Style", Palatino, Georgia, serif', fontStyle: 'italic', fontSize: 12, fill: '#3f2a16', stroke: { color: '#efe2c4', width: 3 } } });
        label.resolution = 2; label.position.set(9, -8); marker.addChild(icon, label); markers.addChild(marker);
        markerLabels.push({ label, marker, countryId: capital.countryId });
      }
    }
    if (localeChanged) {
      for (const child of labels.removeChildren()) child.destroy();
      provinceLabels = [];
      for (const province of map.provinces) {
        if (province.kind !== 'land') continue;
        const name = provinceMapName(province.name[locale]); if (!name) continue;
        const label = new Text({ text: name, style: { fontFamily: '"Iowan Old Style", Palatino, Georgia, serif', fontSize: 11, fill: '#4a321c', stroke: { color: '#efe2c4', width: 2 } } });
        label.resolution = 2; label.anchor.set(0.5); label.position.set(...province.center); labels.addChild(label);
        provinceLabels.push({ label, id: province.id, area: multiArea(province.geometry) });
      }
    }
    highlight.clear();
    const province = selected ? provinceById.get(selected) : undefined;
    if (province) { for (const polygon of province.geometry) for (const ring of polygon) highlight.poly(ring.flat()); highlight.stroke({ color: 0x8a2f22, pixelLine: true, alpha: 0.9 }); }
    render();
  }
  function updateMilitary(state: MilitaryState | null, navigation: Navigation, selectedFormation: string | null, playerId: string | null = null) {
    if (disposed) return;
    forces.update(state, navigation, selectedFormation, playerId);
    render();
  }

  reset();
  return {
    updateTradeRoute: (points) => { tradeRouteLayer.clear(); if (points.length) { tradeRouteLayer.moveTo(...points[0]!); for (const p of points.slice(1)) tradeRouteLayer.lineTo(...p); tradeRouteLayer.stroke({ color: 0x8a2f22, pixelLine: true, alpha: 0.95 }); } render(); },
    setReducedMotion: (value) => { reducedMotion = value; if (value && animation) { cancelAnimationFrame(animation); animation = 0; } },
    setExclusions: (rectangles) => { uiExclusions = rectangles; render(); },
    setGoals: (ids) => {
      // Guldflagga vid varje provins som ett öppet riksmål pekar på.
      for (const child of goalLayer.removeChildren()) child.destroy({ children: true });
      for (const id of new Set(ids)) {
        const province = provinceById.get(id); if (!province) continue;
        const flag = new Graphics()
          .moveTo(0, 6).lineTo(0, -16).stroke({ color: 0x3f2a16, width: 1.6 })
          .moveTo(0, -16).lineTo(13, -12).lineTo(0, -7).closePath().fill({ color: 0xd9a441 }).stroke({ color: 0x3f2a16, width: 1 })
          .circle(0, 6, 2.4).fill({ color: 0x3f2a16 });
        flag.position.set(province.center[0] + 0.01, province.center[1] - 0.01);
        goalLayer.addChild(flag);
      }
      render();
    },
    updateMilitary,
    focusCountry: (ids) => {
      resizeViewport();
      const owned = ids.map((id) => provinceById.get(id)).filter((p): p is Province => Boolean(p));
      if (!owned.length) return;
      if (animation) cancelAnimationFrame(animation); animation = 0;
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (const p of owned) for (const polygon of p.geometry) for (const [px, py] of polygon[0]!) { left = Math.min(left, px); right = Math.max(right, px); top = Math.min(top, py); bottom = Math.max(bottom, py); }
      // Riket med sina grannar: lite luft runt, aldrig närmare än regional nivå.
      scale = Math.max(fitScale * 1.5, Math.min(fitScale * 4, viewportWidth / Math.max(1, right - left) * 0.55, viewportHeight / Math.max(1, bottom - top) * 0.55));
      x = viewportWidth / 2 - (left + right) / 2 * scale; y = viewportHeight / 2 - (top + bottom) / 2 * scale; render();
    },
    focus: (point) => { resizeViewport(); if (animation) cancelAnimationFrame(animation); animation = 0; scale = fitScale * 4; x = viewportWidth / 2 - point[0] * scale; y = viewportHeight / 2 - point[1] * scale; render(); },
    update, zoom: (factor) => zoomAt(factor, [host.clientWidth / 2, host.clientHeight / 2]), reset,
    dispose() {
      if (disposed) return; disposed = true;
      if (animation) cancelAnimationFrame(animation);
      if (pendingRender) cancelAnimationFrame(pendingRender);
      observer.disconnect();
      host.removeEventListener('pointerdown', down); host.removeEventListener('pointermove', move); host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', cancel); host.removeEventListener('pointerleave', leave); host.removeEventListener('wheel', wheel);
      app.destroy(true, { children: true });
    },
  };
}
