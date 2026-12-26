// Översikten: det som väntar, målen, krigen, härarna och uppdragen. Allt syns direkt, inget ligger bakom flikar.
import { forceNumber } from './forceNumber';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import { openYearBook, useYearBooks } from './YearBook';
import { useUIStore } from './store';
import { translate, type TextKey } from './i18n';
import { openRealmPanel } from './realmLinks';
import { RealmGoals } from './RealmGoals';
import { balance } from '../data/scenario';
import { pendingPlayerEvent } from '../sim/systems/events';
import { activeRebellions } from '../sim/systems/interior/rules';
import { activeWars } from '../sim/systems/diplomacy/rules';

export function SituationOverview({ catalog }: { catalog: ReturnTypeOfCatalog }) {
  const books = useYearBooks((s) => s.books);
  const world = useUIStore((s) => s.world), map = useUIStore((s) => s.map), locale = useUIStore((s) => s.locale), t = (key: string) => translate(locale, key as TextKey);
  const actor = world?.playerId;
  if (!world || !actor) return null;
  const name = (id: string) => catalog.countries.find((c) => c.id === id)?.name[locale] ?? t('unresolved'), place = (id: string) => map?.provinces.find((p) => p.id === id)?.name[locale] ?? map?.provinces.find((p) => p.id === useUIStore.getState().navigation[id]?.zoneId)?.name[locale] ?? '';
  const me = world.countries[actor]!, interior = world.interior.countries[actor]!, mine = (o: { to: string }) => o.to === actor;
  const wars = activeWars(world).filter((w) => w.attackers.includes(actor) || w.defenders.includes(actor)), forces = Object.values(world.military.formations).filter((f) => f.owner === actor), missions = world.diplomacy.missions.filter((m) => m.actor === actor);
  const rebellions = activeRebellions(world, actor), offers = world.ai.peaceOffers.filter(mine).length + world.ai.diplomaticOffers.filter(mine).length, willing = world.diplomacy.peaceOffers.filter(mine).length, coalition = world.diplomacy.coalitions[actor]?.length ?? 0;
  const full = Object.entries(me.power).filter(([, value]) => value >= balance.powerCap).map(([kind]) => t(kind));
  const rows: { key: string; mark: string; text: string; run: () => void }[] = [];
  const add = (when: unknown, key: string, mark: string, text: string, run: () => void) => { if (when) rows.push({ key, mark, text, run }); };
  add(pendingPlayerEvent(world), 'event', '✧', t('eventDecisionWaiting'), () => useUIStore.getState().setEventOpen(true));
  add(offers, 'offers', '✉', `${t('incomingOffers')} · ${offers}`, () => openRealmPanel('diplomacy'));
  add(willing, 'willing', '✦', t('overviewPeaceOffers').replace('{count}', String(willing)), () => openRealmPanel('diplomacy'));
  add(rebellions.length, 'rebels', '⚑', `${t('activeRebellions')} · ${rebellions.length}`, () => openRealmPanel('politics'));
  add(me.treasury < 0, 'debt', '!', t('nextDebt'), () => openRealmPanel('economy'));
  add(me.stability < 0, 'stability', '⚖', `${t('deskStabilityWarning')} · ${me.stability}`, () => openRealmPanel('government'));
  add(coalition, 'coalition', '⚑', t('overviewCoalition').replace('{count}', String(coalition)), () => openRealmPanel('diplomacy'));
  add(full.length, 'power', '◇', `${t('overviewPowerCap')}: ${full.join(', ')}`, () => openRealmPanel('technology'));

  return <div className="situation-overview" data-testid="situation-overview">
    {rows.length > 0 && <section aria-label={t('overviewAttention')}><h3>{t('overviewAttention')}</h3><div className="situation-notices">{rows.map((r) => <button key={r.key} data-notice={r.key} onClick={r.run}><span aria-hidden="true">{r.mark}</span>{r.text}</button>)}</div></section>}
    <RealmGoals catalog={catalog} />
    <section aria-label={t('overview_wars')}><h3>{t('overview_wars')}</h3>{wars.length ? <div className="situation-entries">{wars.map((w) => { const foe = w.attackers.includes(actor) ? w.defender : w.attacker, score = w.attackers.includes(actor) ? w.score : -w.score; return <button key={w.id} onClick={() => { useUIStore.getState().selectCountry(foe); useUIStore.getState().openRoom('realm', 'diplomacy'); }}><span>{name(foe)}</span><strong className={score < 0 ? 'is-bad' : 'is-good'} title={t('warScoreNote')}>{score > 0 ? '+' : ''}{score}</strong><small>{w.days} {t('days')} · {t('occupations')}: {w.occupations.length}</small></button>; })}</div> : <p>{t('overviewNoWars')}</p>}</section>
    <section aria-label={t('overview_forces')}><h3>{t('overview_forces')}</h3>{forces.length ? <div className="situation-entries">{forces.map((f) => <button key={f.id} data-force-id={f.id} onClick={() => { const s = useUIStore.getState(); s.selectFormation(f.id); s.focusLocation(f.location); }}><span>{t(f.kind)} {forceNumber(world, f.id)}</span><strong>{f.units.reduce((sum, u) => sum + u.strength, 0).toLocaleString(locale)}</strong><small>{f.recruitDays ? `${t('overviewRecruiting')} · ${f.recruitDays} ${t('days')}` : f.remainingDays ? `${t('overviewMarching')} · ${f.remainingDays} ${t('days')}` : place(f.location) || t('overviewReady')}</small></button>)}</div> : <p>{t('overviewNoForces')}</p>}</section>
    {(missions.length > 0 || interior.mission || interior.culturalProgram) && <section aria-label={t('overview_diplomacy')}><h3>{t('overview_diplomacy')}</h3><div className="situation-entries">
      {missions.map((m) => <button key={m.id} onClick={() => { useUIStore.getState().selectCountry(m.target); useUIStore.getState().openRoom('realm', 'diplomacy'); }}><span>{name(m.target)}</span><strong>{m.remaining} {t('days')}</strong><small>{t(`dip_${m.action}`)}</small></button>)}
      {interior.mission && <button onClick={() => openRealmPanel('religion')}><span>{t('mission')}</span><strong>{Math.ceil(interior.mission.remainingMonths)}</strong><small>{t('monthsRemaining')}</small></button>}
      {interior.culturalProgram && <button onClick={() => openRealmPanel('culture')}><span>{t('culturalProgram')}</span><strong>{interior.culturalProgram.remainingMonths}</strong><small>{t('monthsRemaining')}</small></button>}
    </div></section>}
    <section aria-label={t('yearShelf')}><h3>{t('yearShelf')}</h3>{books.length ? <div className="year-shelf">{books.slice(-12).reverse().map((b) => <button key={b.year} onClick={() => openYearBook(b.year)}>{b.year}</button>)}</div> : <p className="model-note">{t('yearShelfEmpty')}</p>}</section>
  </div>;
}
