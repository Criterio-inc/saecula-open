// Raden överst: riket, tillgångarna, datumet, tiden och menyn. Allt annat ligger i rummen vid kartans kant.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import type { GameConfig } from '../data/schema';
import type { CountryState, PowerKind } from '../data/worldSchema';
import { Icon, type IconName } from './icons';
import { RealmArms } from './RealmArms';
import { useUIStore } from './store';
import { translate, type TextKey } from './i18n';
import { sendGame } from './gameBridge';
import { balance, diplomacyBalance, militaryBalance } from '../data/scenario';
import { economyBreakdown } from '../sim/systems/economy';
import { pendingPlayerEvent } from '../sim/systems/events';
import { rulerOf } from './rulers';

const POWERS: { kind: PowerKind; icon: IconName }[] = [{ kind: 'administration', icon: 'quill' }, { kind: 'diplomacy', icon: 'hands' }, { kind: 'military', icon: 'swords' }];
const money = (value: number, locale: string) => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value / 100);
const whole = (value: number, locale: string) => Math.round(value).toLocaleString(locale);
export function treasuryTip(country: CountryState, locale: string, t: (key: TextKey) => string) {
  return Object.entries(country.ledger).map(([key, value]) => `${t(`ledger_${key}` as TextKey)}: ${money(value, locale)}`).join('\n');
}

function Metric({ icon, label, value, tone = '', details, onInspect }: { icon?: IconName; label: string; value: ReactNode; tone?: string; details: string; onInspect: (label: string, body: string) => void }) {
  return <span className={`metric ${tone}`} title={label}><button onClick={() => onInspect(label, details)} aria-haspopup="dialog">{icon && <Icon name={icon} />}<b>{value}</b><small>{label}</small></button></span>;
}

export function GameBar({ catalog, config }: { catalog: ReturnTypeOfCatalog; config: GameConfig }) {
  const world = useUIStore((s) => s.world), locale = useUIStore((s) => s.locale), menuOpen = useUIStore((s) => s.menuOpen);
  const t = (key: TextKey) => translate(locale, key);
  const [explanation, setExplanation] = useState<{ label: string; body: string } | null>(null), dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (explanation && !dialog.current?.open) dialog.current?.showModal(); else if (!explanation && dialog.current?.open) dialog.current.close(); }, [explanation]);
  const inspect = (label: string, body: string) => setExplanation({ label, body });

  const player = world?.playerId ? world.countries[world.playerId] : undefined, record = catalog.countries.find((c) => c.id === world?.playerId);
  const pending = world ? pendingPlayerEvent(world) : undefined, ended = Boolean(world && world.date >= `${world.endYear}-12-31`);
  const toggle = () => { const state = useUIStore.getState(), now = state.world; if (!now?.playerId) return; if (pendingPlayerEvent(now)) state.setEventOpen(true); else void sendGame({ type: 'timeControl', paused: !now.paused }); };

  // Mellanslag pausar och startar tiden, 1–5 väljer fart. Inte medan man skriver eller har en ruta öppen.
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open]') || useUIStore.getState().screen !== 'atlas') return;
      const target = event.target as HTMLElement | null; if (target?.closest('input,select,textarea,[contenteditable]')) return;
      if (event.key === ' ' && !target?.closest('button,summary,a')) { event.preventDefault(); toggle(); }
      else if (/^[1-5]$/.test(event.key)) void sendGame({ type: 'timeControl', speed: Number(event.key) });
      else if (event.key === 'Escape') { const s = useUIStore.getState(); if (s.menuOpen) s.setMenuOpen(false); else if (s.room) s.openRoom(null); else if (s.selectedFormation) s.selectFormation(null); else s.selectProvince(null); }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);

  const date = world?.date ?? config.startDate;
  const shown = new Intl.DateTimeFormat(locale === 'sv' ? 'sv-SE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  const finance = world && player ? economyBreakdown(world, player.id, balance, militaryBalance, undefined, diplomacyBalance) : null;
  const powerTip = (kind: PowerKind) => player && world ? `${t('initialPower')}: ${balance.initialPower}\n${t('earnedPower')}: ${player.powerLedger.earned[kind]}\n${t('spentPower')}: ${player.powerLedger.spent[kind]}\n${t('overflowPower')}: ${player.powerLedger.overflow[kind]}\n${t('monthlyGain')}: ${balance.powerBase} + ${rulerOf(world, player.id).skills[kind]} + ${player.advisors[kind] ? balance.advisorPower : 0}\n${t('powerCap')}: ${balance.powerCap}` : '';
  const netTip = finance ? `${t('monthlyNetExplanation')}\n\n${t('tax')}: ${money(finance.tax, locale)}\n${t('production')}: ${money(finance.production, locale)}\n${t('trade')}: ${money(finance.trade, locale)}\n${t('diplomacyIncoming')}: ${money(finance.diplomacyIncoming, locale)}\n${t('diplomacyOutgoing')}: −${money(finance.diplomacyOutgoing, locale)}\n${t('marketImports')}: −${money(finance.marketImports, locale)}\n${t('marketFreightForecast')}: −${money(finance.marketFreight, locale)}\n${t('administrationCost')}: −${money(finance.administration, locale)}\n${t('advisorCost')}: −${money(finance.advisors, locale)}\n${t('interest')}: −${money(finance.interest, locale)}\n${t('armyMaintenance')}: −${money(finance.armyMaintenance, locale)}\n${t('fleetMaintenance')}: −${money(finance.fleetMaintenance, locale)}\n${t('fortMaintenance')}: −${money(finance.fortMaintenance, locale)}\n\n${t('marketIncomeNote')}` : '';
  const ruler = world && player ? rulerOf(world, player.id) : null;

  return <header className="game-bar" aria-label={t('gameControls')}>
    {record && world && player ? <button className="hud-country" title={t('returnToRealm')} onClick={() => { const s = useUIStore.getState(); s.selectCountry(record.id); s.openRoom('realm', 'government'); }}>
      <RealmArms country={record} /><span><strong>{record.name[locale]}</strong><small>{ruler?.name?.[locale] ?? t('throneEmpty')}</small></span></button>
      : <button className="hud-country is-brand" onClick={() => useUIStore.getState().openRoom('world')}><span><strong>{config.name}</strong><small>{t('chooseOnMap')}</small></span></button>}
    <div className="game-metrics">{player && finance && <>
      <Metric icon="coin" label={t('treasury')} value={whole(player.treasury / 100, locale)} tone={player.treasury < 0 ? 'is-bad' : ''} details={treasuryTip(player, locale, t)} onInspect={inspect} />
      <Metric label={t('perMonth')} value={`${finance.net >= 0 ? '+' : '−'}${Math.abs(finance.net / 100).toLocaleString(locale, { maximumFractionDigits: 1 })}`} tone={`is-net ${finance.net >= 0 ? 'is-good' : 'is-bad'}`} details={netTip} onInspect={inspect} />
      <Metric icon="men" label={t('manpower')} value={player.manpower.toLocaleString(locale)} details={`${t('manpowerTip')}\n${t('capacity')}: ${finance.manpowerCapacity.toLocaleString(locale)}`} onInspect={inspect} />
      <Metric icon="scales" label={t('stability')} value={player.stability > 0 ? `+${player.stability}` : String(player.stability).replace('-', '−')} tone={player.stability < 0 ? 'is-bad' : ''} details={t('stabilityTip')} onInspect={inspect} />
      <Metric icon="laurel" label={t('prestige')} value={whole(player.prestige, locale)} details={t('prestigeTip')} onInspect={inspect} />
      {POWERS.map(({ kind, icon }) => <Metric key={kind} icon={icon} label={t(kind)} value={Math.floor(player.power[kind])} tone={`is-power${player.power[kind] >= balance.powerCap ? ' is-full' : ''}`} details={powerTip(kind)} onInspect={inspect} />)}
    </>}</div>
    <div className={`time-controls${pending ? ' is-held' : ''}`}>
      <span className="atlas-date" data-date={date}><strong>{shown}</strong><small>{t(ended ? 'campaignOver' : pending ? 'waitingForYou' : world?.paused ? 'pausedDate' : 'runningDate')}</small></span>
      <button className="time-play" aria-label={t(world?.paused ? 'resume' : 'pause')} title={`${t(pending ? 'demoReviewEvent' : world?.paused ? 'resume' : 'pause')} (${t('spaceKey')})`} disabled={!player || ended} onClick={toggle}><span aria-hidden="true">{world?.paused ? '▶' : '❚❚'}</span></button>
      <button className="time-step" aria-label={t('oneDay')} title={t('oneDay')} disabled={!player || ended || !world?.paused || Boolean(pending)} onClick={() => void sendGame({ type: 'advanceDays', days: 1 })}><span aria-hidden="true">▸❙</span></button>
      <span className="time-speed" role="group" aria-label={t('speed')}>{balance.speedDaysPerSecond.map((rate, index) => <button key={rate} aria-label={`${t('speed')} ${index + 1}`} title={`${rate} ${t('daysPerSecond')} (${index + 1})`} aria-pressed={world?.speed === index + 1} className={world && world.speed >= index + 1 ? 'is-lit' : ''} disabled={!player} onClick={() => void sendGame({ type: 'timeControl', speed: index + 1 })} />)}</span>
    </div>
    <button className="bar-menu" aria-expanded={menuOpen} onClick={() => useUIStore.getState().setMenuOpen(!menuOpen)}><Icon name="menu" /><span>{t('menu')}</span></button>
    <dialog className="resource-dialog" ref={dialog} aria-labelledby="resource-explanation-title" onCancel={() => setExplanation(null)} onClose={() => setExplanation(null)}><span className="eyebrow">{t('resourceExplanation')}</span><h2 id="resource-explanation-title">{explanation?.label}</h2><pre>{explanation?.body}</pre><button autoFocus onClick={() => setExplanation(null)}>{t('closeDetails')}</button></dialog>
  </header>;
}
