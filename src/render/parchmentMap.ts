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
import { buildLandscape, engraving } from './parchment/engraving';

interface Callbacks { select: (id: string | null) => void; hover: (id: string | null) => void; camera: (zoom: number) => void; selectFormation: (id: string) => void; command?: (id: string | null) => void }
const INK = 0x4a321c;

export async function createParchmentMap(host: HTMLElement, map: AtlasMap, callbacks: Callbacks, countries: CountryRecord[] = []): Promise<AtlasController> {
  const assets = await loadParchment();
  // Webbsidor med strikta säkerhetsregler förbjuder kod som skapas under körning. Då används Pixis reservväg.
  let mayCompile = true; try { new Function('return 1'); } catch { mayCompile = false; }
  if (!mayCompile) await import('pixi.js/unsafe-eval');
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
  const landscape = buildLandscape(assets, map), seaLayer = new Container(), realmLayer = new Container(), labels = new Container(), markers = new Container(), fortLayer = new Container();
  const routeLayer = new Graphics(), tradeRouteLayer = new Graphics(), forceLayer = new Container(), goalLayer = new Container();
  world.addChild(glaze.mesh, rivers, outlines, boundaries, landscape, seaLayer, realmLayer, labels, markers, goalLayer, fortLayer, routeLayer, tradeRouteLayer, forceLayer, highlight);
  for (const line of map.rivers) { rivers.moveTo(line[0]![0], line[0]![1]); for (const p of line.slice(1)) rivers.lineTo(p[0], p[1]); }
  rivers.stroke({ color: 0x50626b, pixelLine: true, alpha: 0.55 });
  for (const p of map.provinces) if (p.kind === 'land') for (const polygon of p.geometry) for (const ring of polygon) outlines.poly(ring.flat());
  outlines.stroke({ color: 0x6a4b2c, pixelLine: true, alpha: 0.35 });

  // Havet får liv: kompassros, handelsskepp och ett sjöodjur, som på kartor från tiden.
  const seaLife = ([['rose', -3050, 420, 1050, 0], ['ship', -2700, -900, 420, 34], ['ship', -1930, -300, 250, -14], ['ship', -1420, 800, 230, 12], ['ship', 250, 1340, 270, -16], ['ship', 1080, 190, 210, 10], ['serpent', -1560, -2000, 480, 16]] as const).map(([name, sx, sy, km, drift]) => {
    const s = engraving(name); s.position.set(sx, sy); s.scale.set(km / 192 * (drift < 0 ? -1 : 1), km / 192); s.alpha = name === 'rose' ? 0.5 : 0.6; seaLayer.addChild(s); return { s, sx, sy, drift, name };
  });
  // Kartbladets ram: papperskant, graderad skala och skugga mot bordet.
  const sheet = new Graphics(), rim = 95, bar = 42;
  for (let i = 6; i > 0; i--) sheet.rect(frame.x0 - rim - i * 26, frame.y0 - rim - i * 20 + 60, frame.x1 - frame.x0 + 2 * (rim + i * 26), frame.y1 - frame.y0 + 2 * (rim + i * 20)).fill({ color: 0x0d0803, alpha: 0.085 });
  sheet.rect(frame.x0 - rim, frame.y0 - rim, frame.x1 - frame.x0 + 2 * rim, frame.y1 - frame.y0 + 2 * rim).fill({ color: 0xe9d9b4 });
  sheet.rect(frame.x0 - bar, frame.y0 - bar, frame.x1 - frame.x0 + 2 * bar, frame.y1 - frame.y0 + 2 * bar).fill({ color: 0xf4e8ca }).stroke({ color: INK, width: 5 });
  for (const [from, to, across] of [[frame.x0, frame.x1, true], [frame.y0, frame.y1, false]] as const) { const n = 40, d = (to - from) / n; for (let k = 0; k < n; k += 2) for (const near of [true, false]) { const at = from + k * d; if (across) sheet.rect(at, near ? frame.y0 - bar : frame.y1, d, bar); else sheet.rect(near ? frame.x0 - bar : frame.x1, at, bar, d); sheet.fill({ color: 0x6b3b22 }); } }
  sheet.rect(frame.x0, frame.y0, frame.x1 - frame.x0, frame.y1 - frame.y0).stroke({ color: INK, width: 7 }); world.addChildAt(sheet, 0);
  let controllers: Record<string, string | null> = {}, winter = 0, winterTarget = 0, ticker = 0, lastTick = 0;

  let scale = 1, fitScale = 1, x = 0, y = 0;
  let viewportWidth = Math.max(host.clientWidth, 1), viewportHeight = Math.max(host.clientHeight, 1);
  let mode: MapMode = 'political', selected: string | null = null, hovered: string | null = null;
  let ownership: Record<string, string | null> = {}, locale: Locale = 'sv';
  let disposed = false, animation = 0, pendingRender = 0, reducedMotion = false;
  let quality: 'auto' | 'full' | 'simple' = 'auto', simple = false, frames = 0, windowStart = 0, slowWindows = 0;
  let realmLabels: RealmLabel[] = []; const townById = new Map<string, Container>();
  let provinceLabels: { label: Text; id: string; area: number; town: Container }[] = [];
  let markerLabels: { label: Text; marker: Container; countryId: string }[] = [];
  let uiExclusions: { x: number; y: number; width: number; height: number }[] = [];
  const forces = createForces(forceLayer, fortLayer, routeLayer, map, countries, () => locale, () => drawFrame());

  function render() { if (disposed || pendingRender) return; pendingRender = requestAnimationFrame(() => { pendingRender = 0; drawFrame(); }); }
  /** Det som rör sig: hav, skepp, fanor, marscher och strider. Räknar inte om etiketter, så den är billig. */
  function tick(now: number) {
    if (disposed || reducedMotion) { ticker = 0; return; }
    ticker = requestAnimationFrame(tick);
    if (quality === 'auto' && !simple) watchSpeed(now);
    const dt = Math.min(0.1, (now - lastTick) / 1000); if (dt < (simple ? 0.08 : 0.024) || document.hidden || pendingRender) return; lastTick = now;
    winter += (winterTarget - winter) * Math.min(1, dt * 1.6); glaze.setMood(now / 1000, winter);
    for (const { s, sx, sy, drift, name } of seaLife) if (name !== 'rose') { s.position.set(sx + Math.sin(now / 41000 + sx) * drift * 3, sy + Math.sin(now / 1900 + sx) * 3); s.rotation = Math.sin(now / 1500 + sy) * 0.035; }
    forces.animate(dt, now / 1000); app.render();
  }
  /** Under 20 bilder i sekunden tre mätningar i rad: då räcker inte datorn till, och kartan ritas enklare. */
  function watchSpeed(now: number) {
    if (document.hidden || !windowStart || now - windowStart > 12000) { windowStart = now; frames = 0; return; }
    if (++frames < 60) return;
    slowWindows = (now - windowStart) / frames > 50 ? slowWindows + 1 : 0; windowStart = now; frames = 0;
    if (slowWindows >= 3) setSimple(true);
  }
  function setSimple(value: boolean) {
    if (simple === value) return; simple = value; host.dataset.quality = value ? 'simple' : 'full'; glaze.setSimple(value);
    app.renderer.resolution = value ? 1 : Math.min(window.devicePixelRatio || 1, 2); app.renderer.resize(viewportWidth, viewportHeight); render();
  }
  /** Håller kartbladet i bild: man kan inte panorera ut i tomrummet bortom spelplanen. */
  function clamp() {
    const w = (bounds[2] - bounds[0]) * scale, h = (bounds[3] - bounds[1]) * scale;
    // Sidled får kartan glida in under lådorna (ungefär en tredjedel av fönstret), höjdled aldrig ut i tomrummet.
    const slackX = viewportWidth * 0.32;
    x = w + 2 * slackX <= viewportWidth ? (viewportWidth - w) / 2 - bounds[0] * scale : Math.min(slackX - bounds[0] * scale, Math.max(viewportWidth - slackX - bounds[2] * scale, x));
    const edge = rim * scale; y = h <= viewportHeight ? (viewportHeight - h) / 2 - bounds[1] * scale : Math.min(edge - bounds[1] * scale, Math.max(viewportHeight - edge - bounds[3] * scale, y));
  }
  function drawFrame() {
    if (disposed) return;
    if (pendingRender) { cancelAnimationFrame(pendingRender); pendingRender = 0; }
    clamp();
    world.position.set(x, y); world.scale.set(scale);
    const relativeZoom = scale / fitScale, detail = mapDetailLevel(relativeZoom);
    host.dataset.detailLevel = detail; host.dataset.zoom = String(Math.round(relativeZoom * 100));
    outlines.alpha = detail === 'overview' ? 0.12 : detail === 'regional' ? 0.4 : 0.8;
    rivers.alpha = detail === 'overview' ? 0.45 : 0.9;
    const labelScale = 1 / Math.max(scale, 0.001);
    for (const child of markers.children) child.scale.set(labelScale * Math.max(0.8, Math.min(1.5, 0.62 + relativeZoom * 0.1)));
    for (const child of goalLayer.children) child.scale.set(labelScale);
    forces.layout(scale, labelScale, mode, detail, relativeZoom);
    landscape.alpha = Math.max(0, Math.min(1, (relativeZoom - 1.25) / 0.7)) * (mode === 'political' || mode === 'terrain' ? 1 : 0.45); landscape.visible = landscape.alpha > 0;
    // Riksnamnen följer kartans skala; de som blir för små eller för stora på skärmen döljs.
    for (const realm of realmLabels) { const px = realm.size * scale; realm.container.visible = px >= 9 && (px <= 90 || detail !== 'detail'); }
    labels.visible = detail === 'detail' || Boolean(selected || hovered);
    markers.visible = detail !== 'overview';
    const candidates: LabelCandidate[] = [], textById = new Map<string, Text>(), symbolById = new Map<string, Container>();
    const candidate = (id: string, label: Text, px: number, py: number, priority: number) => {
      const box = label.getLocalBounds();
      candidates.push({ id, rect: { x: px + box.x, y: py + box.y, width: box.width, height: box.height }, priority }); textById.set(id, label); label.visible = false;
    };
    for (const { label, id, area, town } of provinceLabels) {
      label.scale.set(labelScale); label.visible = false; town.visible = false; town.scale.set(labelScale * 0.15 * Math.max(0.9, Math.min(1.5, relativeZoom * 0.16)));
      if (labels.visible && (id === selected || id === hovered || detail === 'detail' && Math.sqrt(area) * scale > 120)) candidate(`province:${id}`, label, label.x * scale + x, label.y * scale + y, id === selected ? 170 : id === hovered ? 160 : 30);
    }
    for (const { label, marker, countryId } of markerLabels) {
      label.visible = false; marker.visible = false;
      if (markers.visible) {
        const box = label.getLocalBounds(), id = `capital:${countryId}`;
        candidates.push({ id, rect: { x: marker.x * scale + x - Math.max(18, box.width / 2), y: marker.y * scale + y - 24, width: Math.max(36, box.width), height: 34 + box.height }, priority: 90 });
        textById.set(id, label); symbolById.set(id, marker);
      }
    }
    forces.candidates(candidates, textById, symbolById, scale, x, y);
    const visible = placeLabels(candidates, { x: 14, y: 14, width: Math.max(0, host.clientWidth - 28), height: Math.max(0, host.clientHeight - 28) }, uiExclusions);
    for (const id of visible) { const text = textById.get(id); if (text) text.visible = true; if (id.startsWith('province:')) { const town = townById.get(id.slice(9)); if (town) town.visible = true; } const symbol = symbolById.get(id); if (symbol) symbol.visible = true; }
    forces.reveal(visible);
    host.dataset.visibleLabels = String(visible.size);
    host.dataset.labelLayout = JSON.stringify(candidates.filter((item) => visible.has(item.id)).map((item) => ({ id: item.id, rect: item.rect })));
    host.dataset.exclusionLayout = JSON.stringify(uiExclusions);
    app.render();
    callbacks.camera(Math.round(relativeZoom * 100));
  }
  function fit() { return Math.min(viewportWidth / (bounds[2] - bounds[0]), viewportHeight / (bounds[3] - bounds[1])) * 0.935; }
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
  // Högerklick (två fingrar på styrplattan) skickar den valda hären direkt.
  function menu(event: MouseEvent) { event.preventDefault(); const rect = host.getBoundingClientRect(); callbacks.command?.(hit([event.clientX - rect.left, event.clientY - rect.top])); }
  const cancel = () => { drag = null; host.style.cursor = 'grab'; };
  const leave = () => { if (!drag) { hovered = null; callbacks.hover(null); glaze.setSelection(index(selected), -1); render(); } };
  // Styrplatta: två fingrar panorerar, nyp (ctrlKey) zoomar. Mushjul utan ctrl men med stora steg zoomar också.
  function wheel(event: WheelEvent) {
    event.preventDefault();
    const trackpadPan = !event.ctrlKey && event.deltaMode === 0 && Math.abs(event.deltaY) < 50 && (event.deltaX !== 0 || !Number.isInteger(event.deltaY));
    if (trackpadPan) { x -= event.deltaX; y -= event.deltaY; render(); return; }
    zoomAt(Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015)), local(event), !event.ctrlKey);
  }
  host.addEventListener('contextmenu', menu); host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move); host.addEventListener('pointerup', up);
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
      // Militärläget visar vem som faktiskt håller marken.
      if (mode === 'military') { const holder = controllers[id] ?? owner; colors.push(holder ? countryColor.get(holder) ?? 0x5b2c24 : null); keys.push(holder ? countryIndex.get(holder) ?? 1023 : 0); continue; }
      const color = provinceColor(values.get(id) ?? province, mode, owner);
      let key = colorKeys.get(color); if (key === undefined) { key = colorKeys.size + 1; colorKeys.set(color, key); }
      colors.push(color); keys.push(key);
    }
    // Mark som någon annan än ägaren håller får ockupantens färg i snedstreck.
    const occupiers = meta.provinces.map((id) => { const holder = controllers[id], owner = ownership[id]; return holder && owner && holder !== owner ? countryColor.get(holder) ?? null : null; });
    glaze.setTable(colors, keys, occupiers);
  }
  let lastColors: (() => void) | null = null;
  function update(nextMode: MapMode, nextOwnership: Record<string, string | null>, nextSelected: string | null, nextLocale: Locale, provinceData?: Province[]) {
    if (disposed) return;
    const ownershipChanged = ownership !== nextOwnership, localeChanged = locale !== nextLocale || provinceLabels.length === 0;
    mode = nextMode; ownership = nextOwnership; selected = nextSelected; locale = nextLocale;
    lastColors = () => colorTable(new Map(provinceData?.map((p) => [p.id, p]))); lastColors();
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
        const icon = engraving('city'); icon.scale.set(0.2); icon.position.set(0, 4);
        const label = new Text({ text: shortMapName(capital.name[locale]), style: { fontFamily: '"Iowan Old Style", Palatino, Georgia, serif', fontStyle: 'italic', fontSize: 12, fill: '#3f2a16', stroke: { color: '#efe2c4', width: 3 } } });
        label.resolution = 3; label.anchor.set(0.5, 0); label.position.set(0, 7); marker.addChild(icon, label); markers.addChild(marker);
        markerLabels.push({ label, marker, countryId: capital.countryId });
      }
    }
    if (localeChanged) {
      for (const child of labels.removeChildren()) child.destroy(); townById.clear(); const seats = new Set(map.capitals.map((c) => c.provinceId));
      provinceLabels = [];
      for (const province of map.provinces) {
        if (province.kind !== 'land') continue;
        const name = provinceMapName(province.name[locale]); if (!name) continue;
        const label = new Text({ text: name, style: { fontFamily: '"Iowan Old Style", Palatino, Georgia, serif', fontSize: 11, fill: '#4a321c', stroke: { color: '#efe2c4', width: 2 } } });
        label.resolution = 2; label.anchor.set(0.5); label.position.set(...province.center);
        const town = engraving('town'); town.position.set(province.center[0], province.center[1] - 14); town.visible = false; if (!seats.has(province.id)) { labels.addChild(town); townById.set(province.id, town); } labels.addChild(label);
        provinceLabels.push({ label, id: province.id, area: multiArea(province.geometry), town });
      }
    }
    highlight.clear();
    const province = selected ? provinceById.get(selected) : undefined;
    if (province) { for (const polygon of province.geometry) for (const ring of polygon) highlight.poly(ring.flat()); highlight.stroke({ color: 0x8a2f22, pixelLine: true, alpha: 0.9 }); }
    render();
  }
  function updateMilitary(state: MilitaryState | null, navigation: Navigation, selectedFormation: string | null, playerId: string | null = null) {
    if (disposed) return;
    if (state && state.controllers !== controllers) { controllers = state.controllers; if (lastColors) lastColors(); }
    forces.update(state, navigation, selectedFormation, playerId);
    render();
  }

  reset(); ticker = requestAnimationFrame(tick);
  return {
    updateTradeRoute: (points) => { tradeRouteLayer.clear(); if (points.length) { tradeRouteLayer.moveTo(...points[0]!); for (const p of points.slice(1)) tradeRouteLayer.lineTo(...p); tradeRouteLayer.stroke({ color: 0x8a2f22, pixelLine: true, alpha: 0.95 }); } render(); },
    setReducedMotion: (value) => { reducedMotion = value; if (value && animation) { cancelAnimationFrame(animation); animation = 0; } if (!value && !ticker) ticker = requestAnimationFrame(tick); },
    setDate: (date) => { const day = (Number(date.slice(5, 7)) - 1) * 30.4 + Number(date.slice(8, 10)); winterTarget = Math.max(0, Math.cos((day - 22) / 365 * Math.PI * 2)) ** 0.8; if (reducedMotion) { winter = winterTarget; glaze.setMood(0, winter); render(); } },
    setQuality: (value) => { quality = value; slowWindows = 0; setSimple(value === 'simple'); },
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
    setPlan: (points) => { forces.setPlan(points); render(); },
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
    focus: (point, inset = 0) => { resizeViewport(); if (animation) cancelAnimationFrame(animation); animation = 0; scale = fitScale * 4; x = (viewportWidth + inset) / 2 - point[0] * scale; y = viewportHeight / 2 - point[1] * scale; render(); },
    update, zoom: (factor) => zoomAt(factor, [host.clientWidth / 2, host.clientHeight / 2]), reset,
    dispose() {
      if (disposed) return; disposed = true;
      if (animation) cancelAnimationFrame(animation);
      if (ticker) cancelAnimationFrame(ticker);
      if (pendingRender) cancelAnimationFrame(pendingRender);
      observer.disconnect();
      host.removeEventListener('contextmenu', menu); host.removeEventListener('pointerdown', down); host.removeEventListener('pointermove', move); host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', cancel); host.removeEventListener('pointerleave', leave); host.removeEventListener('wheel', wheel);
      app.destroy(true, { children: true });
    },
  };
}
