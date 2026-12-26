// Notiser på kartans kant (fas 4). Ett klick flyger kartan till platsen; krig mot oss och uppror pausar spelet.
import { useEffect, useRef, useState } from 'react';
import type { World } from '../data/worldSchema';
import { useUIStore } from './store';
import { translate, type TextKey } from './i18n';
import { sendGame } from './gameBridge';
import { diffNotices, type Notice } from './noticeDiff';
import { playScene, type EffectName } from './audio';
import { keepYear, openYearBook } from './YearBook';
import { personOf } from '../sim/systems/court/people';
import { rulerCatalog } from '../data/scenario';
import { goalsFor } from '../sim/systems/goals';
import { interiorScenario } from './InteriorPanels';
import type { ReturnTypeOfCatalog } from './catalogTypes';

const LIMIT = 4, LIFETIME = 14000;
const MARK: Record<Notice['kind'], string> = { warAgainstUs: '⚔', warWe: '⚔', peace: '✦', battleWon: '⚑', battleLost: '⚑', battle: '⚑', siegeWon: '♜', siegeLost: '♜', provinceGained: '◆', provinceLost: '◇', rebellion: '✊', newRuler: '♛', heirBorn: '✧', unionLeft: '♕', year: '❦', goal: '★', peaceOffer: '✦', peaceWish: '✦', diplomaticOffer: '✉' };
/** Ljuden i viktordning: bara det första som passar spelas. */
const LOUD: [EffectName, Notice['kind'][]][] = [['war', ['warAgainstUs', 'warWe', 'rebellion']], ['accession', ['newRuler']], ['defeat', ['battleLost', 'siegeLost', 'provinceLost']], ['victory', ['battleWon', 'siegeWon', 'provinceGained']], ['peace', ['peace', 'peaceOffer', 'peaceWish']], ['battle', ['battle']], ['heir', ['heirBorn', 'goal']], ['year', ['year']]];
const OFFERS = new Set<Notice['kind']>(['peaceOffer', 'peaceWish', 'diplomaticOffer']);

type Shown = Notice & { at: number };

export function MapNotices({ catalog }: { catalog: ReturnTypeOfCatalog }) {
  const world = useUIStore((s) => s.world), locale = useUIStore((s) => s.locale), map = useUIStore((s) => s.map);
  const [items, setItems] = useState<Shown[]>([]);
  const prev = useRef<World | null>(null);
  const t = (key: TextKey) => translate(locale, key);

  useEffect(() => {
    const before = prev.current;
    prev.current = world;
    if (!before || !world) return;
    if (before.playerId !== world.playerId) { setItems([]); keepYear(world); return; }
    const fresh = diffNotices(before, world), year = keepYear(world);
    if (year) fresh.unshift({ kind: 'year', key: `year:${year}`, date: `${year}-12-31`, provinceId: null, subject: String(year), important: false });
    const loudest = LOUD.find(([, kinds]) => fresh.some((n) => kinds.includes(n.kind))); if (loudest && !world.ai.spectator) playScene(loudest[0]);
    if (!fresh.length) return;
    const now = Date.now();
    setItems((list) => {
      const known = new Set(list.map((n) => n.key));
      return [...fresh.filter((n) => !known.has(n.key)).map((n) => ({ ...n, at: now })), ...list].slice(0, 12);
    });
    if (fresh.some((n) => n.important) && !world.ai.spectator) void sendGame({ type: 'timeControl', paused: true });
  }, [world]);

  useEffect(() => {
    if (!items.some((n) => !n.important)) return;
    const timer = setInterval(() => setItems((list) => list.filter((n) => n.important || Date.now() - n.at < LIFETIME)), 1000);
    return () => clearInterval(timer);
  }, [items]);

  if (!world?.playerId || !items.length) return null;
  const country = (id: string | null) => catalog.countries.find((c) => c.id === id)?.name[locale] ?? t('unresolved');
  const person = (id: string | null) => personOf(world, rulerCatalog, id)?.name[locale] ?? t('unresolved');
  const place = (id: string | null) => map?.provinces.find((p) => p.id === id)?.name[locale] ?? t('unresolved');
  const goals = goalsFor(interiorScenario(catalog), world.playerId);
  const goalOf = (id: string | null) => goals.find((g) => g.id === id);
  const target = (n: Notice) => {
    if (n.provinceId) return n.provinceId;
    const goal = goalOf(n.subject);
    if (goal?.condition.kind === 'own') return goal.condition.provinces[0] ?? null;
    if (goal?.condition.kind === 'develop') return goal.condition.province;
    return null;
  };
  const text = (n: Notice) => {
    const title = n.kind === 'goal' ? t(`noticeGoal`).replace('{goal}', t((goalOf(n.subject)?.titleKey ?? 'unresolved') as TextKey)) : t(`notice_${n.kind}` as TextKey).replace('{year}', n.subject ?? '').replace('{ruler}', person(n.subject)).replace('{heir}', person(n.subject)).replace('{realm}', country(n.subject)).replace('{enemy}', country(n.subject)).replace('{place}', place(n.provinceId));
    return title;
  };
  const dismiss = (key: string) => setItems((list) => list.filter((n) => n.key !== key));
  const day = (date: string) => new Intl.DateTimeFormat(locale === 'sv' ? 'sv-SE' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

  // Ett bud leder rakt till svaret; allt annat flyger kartan till platsen.
  const answer = (n: Notice) => { dismiss(n.key); useUIStore.getState().selectCountry(world.playerId); useUIStore.getState().openRoom('realm', 'diplomacy'); };
  // Lappen om ett bud försvinner när budet är besvarat eller har dragits tillbaka.
  const live = (n: Notice) => n.kind === 'peaceOffer' ? world.ai.peaceOffers.some((o) => `offer:${o.id}` === n.key) : n.kind === 'peaceWish' ? world.diplomacy.peaceOffers.some((o) => `wish:${o.warId}` === n.key) : n.kind === 'diplomaticOffer' ? world.ai.diplomaticOffers.some((o) => `talk:${o.id}` === n.key) : true;
  const current = items.filter(live), visible = current.slice(0, LIMIT), hidden = current.length - visible.length;

  return <section className="map-notices" aria-label={t('noticesLabel')} aria-live="polite" data-testid="map-notices">
    {visible.map((n) => {
      const where = target(n), offer = OFFERS.has(n.kind);
      return <article key={n.key} className={`map-notice notice-${n.kind}${n.important ? ' is-important' : ''}`} data-notice={n.kind}>
        <button className="map-notice-main" disabled={!where && !offer && n.kind !== 'year'} onClick={() => { if (n.kind === 'year') { dismiss(n.key); openYearBook(Number(n.subject)); return; } if (offer) { answer(n); return; } if (where) { useUIStore.getState().selectProvince(where); useUIStore.getState().focusLocation(where); } if (!n.important) dismiss(n.key); }}>
          <span className="map-notice-mark" aria-hidden="true">{MARK[n.kind]}</span>
          <span><small>{day(n.date)}{n.important ? ` · ${t('noticePaused')}` : ''}</small><strong>{text(n)}</strong>{(where || offer || n.kind === 'year') && <em>{t(n.kind === 'year' ? 'noticeRead' : offer ? 'noticeAnswer' : 'noticeShow')} <span aria-hidden="true">→</span></em>}</span>
        </button>
        <button className="map-notice-close" aria-label={t('noticeClose')} onClick={() => dismiss(n.key)}>×</button>
      </article>;
    })}
    {hidden > 0 && <button className="map-notice-more" onClick={() => setItems((list) => list.slice(0, LIMIT))}>{t('noticeMore').replace('{n}', String(hidden))}</button>}
  </section>;
}
