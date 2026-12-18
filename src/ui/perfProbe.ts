// Prestandaprov som körs inne i spelet: i Mac-appen med SAECULA_PERF=<fil>, i webbläsaren med ?perf i adressen.
// Startar en svensk kampanj, mäter bildrutor medan kartan flyttas, först pausat och sedan på högsta speltakt,
// och räknar hur lång tid ett spelår tar. Resultatet går till filen (appen) eller konsolen (webbläsaren).
import { useUIStore } from './store';
import { sendGame } from './gameBridge';
import { newCampaign } from './campaign';
import { eventsCatalog } from '../data/scenario';
import { performanceRequested, performanceSeconds, quitApp, reportPerformance } from './desktop';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(test: () => boolean, ms = 60000) { const end = performance.now() + ms; while (!test()) { if (performance.now() > end) throw new Error('timeout'); await wait(100); } }

function frames(ms: number, during: () => void): Promise<{ fps: number; p95: number; longest: number; over33: number; stalled: boolean }> {
  return new Promise((done) => {
    const gaps: number[] = []; let last = performance.now(), finished = false; const end = last + ms;
    const timer = setInterval(during, 1200);
    const finish = (stalled: boolean) => {
      if (finished) return; finished = true; clearInterval(timer);
      const sorted = [...gaps].sort((a, b) => a - b), mean = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
      done({ fps: mean ? +(1000 / mean).toFixed(1) : 0, p95: +(sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(1), longest: +(sorted[sorted.length - 1] ?? 0).toFixed(1), over33: gaps.filter((g) => g > 33).length, stalled });
    };
    const step = (now: number) => { if (finished) return; gaps.push(now - last); last = now; if (now < end) requestAnimationFrame(step); else finish(false); };
    requestAnimationFrame(step);
    // Ritar fönstret inte alls (dolt bakom andra) avslutas mätningen ändå och märks som stannad.
    setTimeout(() => finish(true), ms + 5000);
  });
}

/** Håller spelet igång: svarar på väntande händelser och släpper pauser som notiser eller händelser satt. */
async function keepRunning() {
  const w = useUIStore.getState().world; if (!w?.paused) return;
  const pending = w.events.pending.find((e) => e.countryId === w.playerId);
  const event = pending && eventsCatalog.events.find((e) => e.id === pending.eventId);
  if (pending && event) await sendGame({ type: 'chooseEvent', instanceId: pending.id, optionId: event.options[0]!.id });
  await sendGame({ type: 'timeControl', paused: false, speed: 5 });
}

/** Lagringen ska överleva en omstart av appen: provet läser förra körningens märke och skriver ett nytt. */
async function storageMarker(): Promise<{ local: string | null; indexed: string | null }> {
  const now = new Date().toISOString(), local = localStorage.getItem('saecula-probe'); localStorage.setItem('saecula-probe', now);
  const db = await new Promise<IDBDatabase>((ok, fail) => { const r = indexedDB.open('saecula-probe', 1); r.onupgradeneeded = () => r.result.createObjectStore('marks'); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
  const indexed = await new Promise<string | null>((ok) => { const t = db.transaction('marks', 'readwrite'), store = t.objectStore('marks'), g = store.get('last'); g.onsuccess = () => { store.put(now, 'last'); ok((g.result as string) ?? null); }; g.onerror = () => ok(null); });
  db.close(); return { local, indexed };
}

export async function runPerformanceProbe() {
  const browser = new URLSearchParams(location.search).has('perf');
  if (!browser && !(await performanceRequested())) return;
  try {
    await until(() => useUIStore.getState().workerStatus === 'ready');
    await newCampaign(undefined, 42);
    await sendGame({ type: 'chooseCountry', countryId: 'sweden' });
    useUIStore.getState().setScreen('atlas');
    await until(() => useUIStore.getState().rendererStatus === 'ready');
    await wait(2500);
    const places = (useUIStore.getState().map?.provinces ?? []).filter((p) => p.kind === 'land').filter((_, i) => i % 37 === 0).map((p) => p.id);
    // Var tiden går: beräkning (många dagar i ett anrop) eller överföring (många anrop med en dag var).
    const answerEvents = async () => { const w = useUIStore.getState().world!; const pending = w.events.pending.find((e) => e.countryId === w.playerId); const event = pending && eventsCatalog.events.find((e) => e.id === pending.eventId); if (pending && event) await sendGame({ type: 'chooseEvent', instanceId: pending.id, optionId: event.options[0]!.id }); };
    const timed = async (calls: number, days: number) => { let total = 0, done = 0; for (let i = 0; i < calls; i++) { await answerEvents(); const t0 = performance.now(); const snap = await sendGame({ type: 'advanceDays', days }); total += performance.now() - t0; if (snap) done += days; } return { msPerCall: +(total / calls).toFixed(1), days: done }; };
    const compute = await timed(3, 30), transfer = await timed(20, 1);
    let k = 0; const pan = () => { useUIStore.getState().focusLocation(places[k++ % places.length]!); };
    const paused = await frames(8000, pan);
    const startDate = useUIStore.getState().world!.date;
    await sendGame({ type: 'timeControl', paused: false, speed: 5 });
    const runner = setInterval(() => void keepRunning(), 400);
    const began = performance.now();
    const running = await frames((browser ? 20 : await performanceSeconds()) * 1000, pan);
    clearInterval(runner);
    const elapsed = performance.now() - began, endDate = useUIStore.getState().world!.date;
    await sendGame({ type: 'timeControl', paused: true });
    const days = (Date.parse(endDate) - Date.parse(startDate)) / 86400000;
    const desktop = (window as unknown as { __TAURI__?: Record<string, Record<string, unknown>> }).__TAURI__;
    const wiring = desktop ? { dialogSave: typeof desktop.dialog?.save, fsWrite: typeof desktop.fs?.writeFile, openUrl: typeof desktop.opener?.openUrl } : null;
    const result = { previousRun: await storageMarker(), wiring, compute, transfer, engine: navigator.userAgent, window: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, paused, running, startDate, endDate, days, msPerYear: days ? Math.round((elapsed / days) * 365) : null };
    const text = JSON.stringify(result, null, 2);
    if (browser) console.log(`SAECULA_PERF ${text}`); else { await reportPerformance(text); await quitApp(); }
  } catch (error) {
    const text = JSON.stringify({ error: error instanceof Error ? error.message : String(error) });
    if (browser) console.log(`SAECULA_PERF ${text}`); else await reportPerformance(text);
  }
}
