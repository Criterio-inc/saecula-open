// Korten på kartan: riket man kan välja, landskapet man har klickat på och det viktigaste att göra just nu.
// Korten ger samma order som panelerna; inga spelregler ligger här.
import { useState } from 'react';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import { RealmArms } from './RealmArms';
import { useUIStore } from './store';
import { translate, type TextKey } from './i18n';
import { sendGame } from './gameBridge';
import { interiorScenario } from './InteriorPanels';
import { DevelopmentDecision, type DevelopmentKind } from './DevelopmentDecision';
import { rulerOf, titleKey } from './rulers';
import { Portrait } from './Portrait';
import { balance, eventsCatalog, militaryBalance } from '../data/scenario';
import { developmentQuote } from '../sim/systems/economy';
import { pendingPlayerEvent } from '../sim/systems/events';
import { goalProgress } from '../sim/systems/goals';

/** Innan spelet har börjat: riket man har klickat på, och knappen som sätter en på tronen. */
export function RealmPick({ catalog }: { catalog: ReturnTypeOfCatalog }) {
  const world = useUIStore((s) => s.world), selected = useUIStore((s) => s.selectedCountry), ownership = useUIStore((s) => s.ownership), locale = useUIStore((s) => s.locale), t = (k: TextKey) => translate(locale, k);
  if (!world || world.playerId) return null;
  const record = catalog.countries.find((c) => c.id === selected), count = record ? Object.values(ownership).filter((id) => id === record.id).length : 0;
  if (!record) return <section className="map-card realm-pick is-empty"><strong>{t('pickTitle')}</strong><p>{t('pickBody')}</p></section>;
  const ruler = rulerOf(world, record.id, record.color), government = world.countries[record.id]?.government;
  return <section className="map-card realm-pick" aria-label={record.name[locale]}>
    <header>{ruler.sitter ? <Portrait sitter={ruler.sitter} size={64} /> : <RealmArms country={record} large />}<span><strong>{record.name[locale]}</strong><small>{ruler.name ? `${t(titleKey(ruler.title, ruler.female))} ${ruler.name[locale]}` : t('throneEmpty')}{government ? ` · ${t(government as TextKey)}` : ''}</small></span></header>
    <p>{count ? t('pickLands').replace('{count}', String(count)) : t('noTerritorialSimulation')}</p>
    <div className="card-actions"><button className="is-primary" disabled={!count} onClick={() => { useUIStore.getState().openRoom(null); void sendGame({ type: 'chooseCountry', countryId: record.id }); }}>{t('playAs').replace('{country}', record.name[locale])}</button></div>
  </section>;
}

export function ProvinceCard({ catalog }: { catalog: ReturnTypeOfCatalog }) {
  const world = useUIStore((s) => s.world), id = useUIStore((s) => s.selectedProvince), map = useUIStore((s) => s.map), locale = useUIStore((s) => s.locale), t = (k: TextKey) => translate(locale, k);
  const [develop, setDevelop] = useState<DevelopmentKind | null>(null);
  const province = map?.provinces.find((p) => p.id === id);
  if (!world?.playerId || !province || province.kind !== 'land' || !id) return null;
  const state = world.provinces[id]!, ownerId = world.ownership[id] ?? null, owner = catalog.countries.find((c) => c.id === ownerId), mine = Boolean(ownerId) && ownerId === world.playerId, holder = world.military.controllers[id];
  const good = balance.goods.find((g) => g.id === state.tradeGood), infantry = militaryBalance.units.find((u) => u.id === 'infantry')!, tax = mine ? developmentQuote(world, world.playerId, id, 'tax', balance) : null, player = world.countries[world.playerId]!;
  const troops = Object.values(world.military.formations).filter((f) => f.location === id && f.kind === 'army').reduce((sum, f) => sum + f.units.reduce((n, u) => n + u.strength, 0), 0), fort = world.military.forts[id]?.level ?? 0;
  const held = holder && holder !== ownerId ? catalog.countries.find((c) => c.id === holder)?.name[locale] ?? t('rebels') : null;
  return <section className="map-card province-card" aria-label={province.name[locale]} data-testid="province-card">
    <header>{owner && <RealmArms country={owner} />}<span><strong>{province.name[locale]}</strong><small>{owner?.name[locale] ?? t('noOwner')}{held ? ` · ${t('heldBy').replace('{country}', held)}` : ''}</small></span><button aria-label={t('closeProvince')} onClick={() => useUIStore.getState().selectProvince(null)}>×</button></header>
    <dl><div><dt>{t('population')}</dt><dd>{state.population?.toLocaleString(locale) ?? '–'}</dd></div><div><dt>{t('tradeGood')}</dt><dd>{good?.name[locale] ?? '–'}</dd></div><div><dt>{t('terrain')}</dt><dd>{t(province.terrain)}</dd></div><div><dt>{t(troops || !fort ? 'troops' : 'fortLevel')}</dt><dd>{troops || !fort ? troops.toLocaleString(locale) : fort}</dd></div></dl>
    <div className="card-actions">{mine && tax ? <>
      <button disabled={player.treasury < infantry.cost || player.manpower < infantry.manpower} onClick={() => void sendGame({ type: 'recruit', provinceId: id, unitType: 'infantry' })}><b>{t('cardRecruit')}</b><small>{(infantry.cost / 100).toLocaleString(locale)} {t('coins')} · {infantry.manpower.toLocaleString(locale)} {t('menShort')}</small></button>
      <button aria-haspopup="dialog" onClick={() => setDevelop('tax')}><b>{t('cardDevelop')}</b><small>{(tax.cost / 100).toLocaleString(locale, { maximumFractionDigits: 1 })} {t('coins')} · {balance.developmentPowerCost} {t('administration')}</small></button>
      <button onClick={() => useUIStore.getState().openRoom('province')}><b>{t('cardMore')}</b><small>{t('cardMoreHint')}</small></button></>
      : <>{ownerId && <button onClick={() => { useUIStore.getState().selectCountry(ownerId); useUIStore.getState().openRoom('realm', 'diplomacy'); }}><b>{t('diplomacy')}</b><small>{t('cardTalk').replace('{country}', owner?.name[locale] ?? '')}</small></button>}
        {ownerId && <button onClick={() => { useUIStore.getState().selectCountry(ownerId); useUIStore.getState().openRoom('realm', 'government'); }}><b>{t('cardRealm')}</b><small>{owner?.name[locale]}</small></button>}
        <button onClick={() => useUIStore.getState().openRoom('province')}><b>{t('cardAbout')}</b><small>{t('cardAboutHint')}</small></button></>}
    </div>
    {develop && <DevelopmentDecision provinceId={id} kind={develop} onKind={setDevelop} onClose={() => setDevelop(null)} />}
  </section>;
}

/** Ett kort i taget: det viktigaste spelaren kan göra just nu. */
export function NextStep({ catalog }: { catalog: ReturnTypeOfCatalog }) {
  const world = useUIStore((s) => s.world), locale = useUIStore((s) => s.locale); if (!world?.playerId || world.military.exercise || world.ai.spectator) return null;
  const me = world.playerId, t = (k: string) => translate(locale, k as TextKey), name = (id: string) => catalog.countries.find((c) => c.id === id)?.name[locale] ?? t('unresolved');
  const open = (tab: 'diplomacy' | 'military' | 'economy') => { useUIStore.getState().selectCountry(me); useUIStore.getState().openRoom('realm', tab); };
  const pending = pendingPlayerEvent(world), offer = world.ai.peaceOffers.find((o) => o.to === me), willing = world.diplomacy.peaceOffers.find((o) => o.to === me), proposal = world.ai.diplomaticOffers.find((o) => o.to === me);
  const war = Object.values(world.diplomacy.wars).find((w) => !w.ended && (w.attackers.includes(me) || w.defenders.includes(me))), enemy = war ? (war.attackers.includes(me) ? war.defender : war.attacker) : null;
  const lost = Object.keys(world.ownership).filter((p) => world.ownership[p] === me && world.military.controllers[p] !== me), goal = goalProgress(world, interiorScenario(catalog), me).find((g) => !g.done);
  const card = pending ? { kind: 'event', mark: '✧', over: t('nextCouncil'), title: t(eventsCatalog.events.find((e) => e.id === pending.eventId)!.titleKey), body: t('nextCouncilBody'), act: t('demoReviewEvent'), run: () => useUIStore.getState().setEventOpen(true) }
    : offer ? { kind: 'peace', mark: '✦', over: t('incomingPeace'), title: t('notice_peaceOffer').replace('{enemy}', name(offer.from)), body: t('nextOfferBody'), act: t('nextOfferAct'), run: () => open('diplomacy') }
    : willing ? { kind: 'peace', mark: '✦', over: t('nextWilling'), title: t('notice_peaceWish').replace('{enemy}', name(willing.from)), body: t('nextWillingBody'), act: t('negotiatePeace'), run: () => open('diplomacy') }
    : proposal ? { kind: 'offer', mark: '✉', over: t('incomingDiplomacy'), title: name(proposal.from), body: t(`incomingDip_${proposal.action}`).replace('{country}', name(proposal.from)).replace('{rate}', '20'), act: t('nextOfferAct'), run: () => open('diplomacy') }
    : war && enemy ? { kind: 'war', mark: '⚔', over: t('nextWar'), title: `${name(war.attacker)} – ${name(war.defender)}`, body: lost.length ? t('nextWarLost').replace('{count}', String(lost.length)) : t('nextWarHeld'), act: t('nextWarAct'), run: () => { const id = lost[0] ?? war.occupations[0] ?? Object.keys(world.ownership).find((p) => world.ownership[p] === enemy); if (id) useUIStore.getState().focusLocation(id); open('military'); } }
    : world.countries[me]!.treasury < 0 ? { kind: 'debt', mark: '!', over: t('nextDebt'), title: t('nextDebtTitle'), body: t('nextDebtBody'), act: t('nextDebtAct'), run: () => open('economy') }
    : goal ? { kind: 'goal', mark: '★', over: t('nextGoal'), title: t(goal.goal.titleKey), body: t(goal.goal.bodyKey).replace('{n}', goal.target.toLocaleString(locale)), act: t(goal.provinces[0] ? 'nextGoalAct' : 'nextGoalOpen'), run: () => { const id = goal.provinces[0]; if (id) { useUIStore.getState().selectProvince(id); useUIStore.getState().focusLocation(id); } else useUIStore.getState().openRoom('overview'); } } : null;
  return card && <section className={`next-card is-${card.kind}`} data-testid="next-step"><span className="next-seal" aria-hidden="true">{card.mark}</span><div><small>{card.over}</small><strong>{card.title}</strong><p>{card.body}</p><button onClick={card.run}>{card.act}</button></div></section>;
}
