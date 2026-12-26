// Menyn uppe till höger: spara, hjälp, språk och övning. Stängd så länge man spelar.
import { useEffect, useRef, useState } from 'react';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import type { GameConfig } from '../data/schema';
import { useUIStore } from './store';
import { translate, type TextKey } from './i18n';
import { sendGame } from './gameBridge';
import { readSave } from '../save/localSave';
import { loadCampaign, saveCampaign } from './campaign';
import { openDemoJourney } from './DemoJourney';
import { ExerciseControls } from './MilitaryPanel';
import { RealmLedger } from './RealmLedger';

const LOAD_ERRORS: Record<string, TextKey> = {
  TEN_D_SAVE_REQUIRES_RELEASE: 'loadTenD', TEN_C_SAVE_REQUIRES_RELEASE: 'loadTenC', TEN_B_SAVE_REQUIRES_RELEASE: 'loadTenB', V1_SAVE_REQUIRES_VERSION_ONE: 'loadVersionOne',
  UNKNOWN_SAVE_VERSION: 'loadUnsupportedVersion', INCOMPATIBLE_SAVE: 'loadUnsupportedVersion', SAVE_CHECKSUM_FAILED: 'loadChecksumFailed',
};

export function GameMenu({ config, catalog }: { config: GameConfig; catalog: ReturnTypeOfCatalog }) {
  const world = useUIStore((s) => s.world), locale = useUIStore((s) => s.locale), open = useUIStore((s) => s.menuOpen), error = useUIStore((s) => s.actionError), autosave = useUIStore((s) => s.autosaveStatus);
  const [status, setStatus] = useState<TextKey | null>(null), [busy, setBusy] = useState(false), file = useRef<HTMLInputElement>(null);
  const t = (key: TextKey) => translate(locale, key);
  const player = world?.playerId ? world.countries[world.playerId] : undefined, record = catalog.countries.find((c) => c.id === world?.playerId);
  const close = () => useUIStore.getState().setMenuOpen(false);

  async function save(exportFile = false) {
    setBusy(true); setStatus(null);
    try { const result = await saveCampaign(`${record?.name[locale] ?? config.name} · ${world!.date}`, exportFile); setStatus(result.localSaved ? 'saveDone' : 'exportWithoutLocal'); }
    catch { setStatus('saveFailed'); } finally { setBusy(false); }
  }
  async function load(chosen?: File) {
    setBusy(true); setStatus(null);
    try { await sendGame({ type: 'timeControl', paused: true }); const bytes = chosen ? new Uint8Array(await chosen.arrayBuffer()) : await readSave(world!.military.exercise); await loadCampaign(bytes); setStatus('loadDone'); close(); }
    catch (reason) { setStatus((reason instanceof Error && LOAD_ERRORS[reason.message]) || 'loadFailed'); } finally { setBusy(false); }
  }
  // ⌘S (Ctrl+S) sparar kampanjen, som i andra Mac-program.
  const quick = useRef<() => void>(() => {});
  quick.current = () => { if (world?.playerId && !world.military.exercise && !busy) void save(); };
  useEffect(() => { const key = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') { event.preventDefault(); quick.current(); } }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, []);
  // Besked om sparning försvinner av sig själv; fel står kvar tills nästa försök.
  useEffect(() => { if (status !== 'saveDone' && status !== 'loadDone') return; const timer = setTimeout(() => setStatus(null), 6000); return () => clearTimeout(timer); }, [status]);

  const text = error ? (t(`error_${error}` as TextKey) ?? t('actionFailed')) : status ? t(status) : null;
  return <>
    <p className={`game-feedback${text ? ' is-shown' : ''}${error ? ' is-error' : ''}`} role="status">{text}</p>
    {autosave === 'failed' && <span className="autosave-status" role="status">{t('autosave_failed')}</span>}
    {world && world.date >= `${world.endYear}-12-31` && <p className="campaign-ended" role="status">{t('campaignEnded')}</p>}
    <input ref={file} type="file" className="sr-only" accept=".gz,.saecula.gz" tabIndex={-1} aria-label={t('importSaveFile')} onChange={(event) => { const chosen = event.target.files?.[0]; if (chosen) void load(chosen); event.target.value = ''; }} />
    <section className="game-menu" aria-label={t('menu')} hidden={!open}>
      <h2>{t('menu')}</h2>
      <button className="menu-row is-strong" onClick={() => { close(); void sendGame({ type: 'timeControl', paused: true }); useUIStore.getState().setScreen('home'); }}>{t('mainMenu')}</button>
      <div className="save-controls" role="group" aria-label={t('saveTools')}>
        <button onClick={() => void save()} disabled={busy || !player} title="⌘S">{t('save')}</button><button onClick={() => void load()} disabled={busy}>{t('load')}</button>
        <button onClick={() => void save(true)} disabled={busy || !player}>{t('exportSave')}</button><button onClick={() => file.current?.click()} disabled={busy}>{t('importSave')}</button>
      </div>
      {autosave === 'saved' && <small className="menu-note">{t('autosave_saved')}</small>}
      {world?.playerId && !world.military.exercise && <button className="menu-row" onClick={() => { close(); void openDemoJourney(); }}>{t('demoReopen')}</button>}
      <button className="menu-row" onClick={() => { close(); useUIStore.getState().setGuideOpen(true); }}>{t('playerGuide')}</button>
      <RealmLedger catalog={catalog} />
      <button className="menu-row" onClick={() => useUIStore.getState().openRoom('world')}>{t('aboutMap')}</button>
      <button className="menu-row" data-feedback-trigger aria-haspopup="dialog" onClick={() => useUIStore.getState().setFeedbackOpen(true)}>{t('feedbackTitle')}</button>
      <label className="menu-row language">{t('language')}<select value={locale} onChange={(event) => useUIStore.getState().setLocale(event.target.value === 'en' ? 'en' : 'sv')}><option value="sv">{t('sv')}</option><option value="en">{t('en')}</option></select></label>
      <details className="exercise-tool"><summary>{t('militaryExerciseTools')}</summary><p>{t('exerciseSafety')}</p><ExerciseControls /></details>
    </section>
  </>;
}
