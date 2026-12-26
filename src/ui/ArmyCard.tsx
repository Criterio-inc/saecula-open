// Kortet för den här eller flotta man har klickat på: styrka, läge och de order man oftast ger.
import { useEffect, useMemo } from 'react';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import { RealmArms } from './RealmArms';
import { useUIStore } from './store';
import { translate, type TextKey } from './i18n';
import { useActionFeedback } from './useActionFeedback';
import { militaryBalance } from '../data/scenario';
import { engaged, hostile, hasHostilities, reinforcementQuote, strength, transportCapacity } from '../sim/systems/military/rules';
import { daysLeft, gather, idle, marchPlan, stackOf } from './marching';

export function ArmyCard({ catalog }: { catalog: ReturnTypeOfCatalog }) {
  const world = useUIStore((s) => s.world), id = useUIStore((s) => s.selectedFormation), map = useUIStore((s) => s.map), nodes = useUIStore((s) => s.navigation), locale = useUIStore((s) => s.locale), marching = useUIStore((s) => s.marching), hovered = useUIStore((s) => s.hoveredProvince), error = useUIStore((s) => s.actionError);
  const { run, pending } = useActionFeedback(), t = (k: string) => translate(locale, k as TextKey), n = (v: number) => v.toLocaleString(locale);
  const force = id ? world?.military.formations[id] : undefined, mine = Boolean(force && force.owner === world?.playerId);
  const plan = useMemo(() => world && map && force && mine && marching && hovered && hovered !== force.location ? marchPlan(world, map, nodes, force, hovered) : null, [world, map, nodes, force, mine, marching, hovered]);
  useEffect(() => {
    if (!force) return;
    const key = (e: KeyboardEvent) => { if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return; const s = useUIStore.getState(); if (s.marching) s.setMarching(false); else s.selectFormation(null); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [force]);
  if (!world?.playerId || !map || !force) return null;
  const place = (p: string) => map.provinces.find((x) => x.id === (nodes[p]?.zoneId ?? p))?.name[locale] ?? p, rebels = world.interior.rebellions[force.owner], owner = catalog.countries.find((c) => c.id === (rebels?.countryId ?? force.owner));
  const stack = stackOf(world, force), men = stack.reduce((sum, f) => sum + strength(f), 0), land = force.kind === 'army', fighting = engaged(world, force.id), free = idle(world, force), leader = force.leaderId ? world.military.leaders[force.leaderId] : null;
  const siege = Object.values(world.military.sieges).find((s) => s.provinceId === force.location && s.attacker === force.owner), country = world.countries[world.playerId]!;
  const status = force.recruitDays ? t('armyTraining').replace('{days}', n(force.recruitDays)) : fighting ? t('armyFighting') : force.retreating ? t('armyFleeing').replace('{place}', place(force.route.at(-1) ?? force.location))
    : force.remainingDays ? t('armyMarching').replace('{place}', place(force.route.at(-1)!)).replace('{days}', n(daysLeft(world, map, nodes, force))) : siege ? t('armySieging').replace('{share}', n(Math.min(100, siege.progress))) : force.embarkedOn ? t('armyAboard') : force.blockading ? t('armyBlockading') : t('armyReady');
  const need = stack.reduce((sum, f) => { const q = reinforcementQuote(f, militaryBalance); return { cost: sum.cost + q.cost, manpower: sum.manpower + q.manpower }; }, { cost: 0, manpower: 0 }), away = Object.values(world.military.formations).some((f) => f.owner === force.owner && f.kind === force.kind && f.location !== force.location && idle(world, f));
  const fleet = land && free ? Object.values(world.military.formations).find((f) => f.owner === force.owner && f.kind === 'fleet' && idle(world, f) && nodes[f.location]?.coasts.includes(force.location) && transportCapacity(f, militaryBalance) >= men) : undefined;
  const act = (steps: Parameters<typeof run>[0][]) => void (async () => { for (const step of steps) if (!await run(step)) return; })();
  const hint = marching ? plan === 'noAccess' ? t('marchNoAccess').replace('{country}', catalog.countries.find((c) => c.id === world.ownership[hovered ?? ''])?.name[locale] ?? place(hovered ?? '')) : plan === 'noRoute' ? t(land ? 'marchNoRoute' : 'sailNoRoute') : plan ? plan.land ? t('marchLand').replace('{place}', place(plan.land)) : t(plan.crowded === null ? 'marchPreview' : 'marchCrowded').replace('{place}', place(hovered!)).replace('{days}', n(plan.days)).replace('{men}', n(plan.crowded ?? 0)) : t(land ? 'marchPick' : 'sailPick') : null;
  return <section className="map-card army-card" aria-label={t(land ? 'army' : 'fleet')} data-testid="army-card" data-formation={force.id} data-marching={marching}>
    <header>{owner && <RealmArms country={owner} />}<span><strong>{land ? t('armyTitle').replace('{men}', n(men)) : t(men === 1 ? 'fleetTitleOne' : 'fleetTitle').replace('{ships}', n(stack.reduce((sum, f) => sum + f.units.filter((u) => u.strength > 0).length, 0)))}</strong><small>{rebels ? t('rebels') : owner?.name[locale]} · {place(force.location)}{!mine && hostile(world, world.playerId, force.owner) ? ` · ${t('enemy')}` : ''}</small></span><button aria-label={t('closeArmy')} onClick={() => useUIStore.getState().selectFormation(null)}>×</button></header>
    <dl><div><dt>{t('armyStatus')}</dt><dd>{status}</dd></div><div><dt>{t('morale')}</dt><dd><span className="morale-bar" role="img" aria-label={`${Math.round(force.morale)} %`}><i style={{ width: `${force.morale / militaryBalance.moraleMax * 100}%` }} /></span></dd></div><div><dt>{t('commander')}</dt><dd title={leader ? `${t('leaderAttributes')}: ${leader.fire} / ${leader.shock} / ${leader.maneuver} / ${leader.siege}` : undefined}>{leader ? '★'.repeat(Math.max(1, Math.round((leader.fire + leader.shock + leader.maneuver + leader.siege) / 4))) : t('noCommander')}</dd></div></dl>
    {hint && <p className={`march-hint${typeof plan === 'string' || plan?.crowded ? ' is-warning' : ''}`} role="status">{hint}</p>}{error && !marching && <p className="march-hint is-warning" role="alert">{t(`error_${error}`)}</p>}
    {mine && <div className="card-actions">
      {fighting ? <button disabled={pending} onClick={() => act([{ type: 'retreat', formationId: force.id }])}><b>{t('armyRetreat')}</b><small>{t('armyRetreatHint')}</small></button>
        : <button className={marching ? 'is-on' : 'is-primary'} aria-pressed={marching} disabled={Boolean(force.recruitDays || force.retreating || force.embarkedOn)} onClick={() => useUIStore.getState().setMarching(!marching)}>{t(marching ? 'marchCancel' : land ? 'armyMarch' : 'fleetSail')}</button>}
      {need.cost > 0 && free ? <button disabled={pending || country.treasury < need.cost || country.manpower < need.manpower} onClick={() => act(stack.filter((f) => reinforcementQuote(f, militaryBalance).cost > 0).map((f) => ({ type: 'reinforceFormation' as const, formationId: f.id })))}><b>{t('armyRefill')}</b><small>{n(need.cost / 100)} {t('coins')} · {n(need.manpower)} {t('menShort')}</small></button>
        : !leader && free ? <button disabled={pending || country.treasury < militaryBalance.leaderCost || country.power.military < militaryBalance.leaderPower} onClick={() => act([{ type: 'appointLeader', formationId: force.id }])}><b>{t('armyLeader')}</b><small>{n(militaryBalance.leaderCost / 100)} {t('coins')} · {militaryBalance.leaderPower} {t('military')}</small></button> : null}
      {fleet ? <button disabled={pending} onClick={() => act([...stack.slice(1).map((f) => ({ type: 'mergeFormations' as const, formationId: force.id, otherId: f.id })), { type: 'embark', armyId: force.id, fleetId: fleet.id }])}><b>{t('embark')}</b><small>{t('embarkHint')}</small></button>
        : !land && free && hasHostilities(world, force.owner) ? <button disabled={pending} onClick={() => act([{ type: 'blockade', formationId: force.id, enabled: !force.blockading }])}><b>{t(force.blockading ? 'stopBlockade' : 'startBlockade')}</b></button>
        : free && away && land ? <button disabled={pending} onClick={() => void gather(force)}><b>{t('armyGather')}</b><small>{t('armyGatherHint')}</small></button>
        : free && force.units.length > 1 ? <button disabled={pending} onClick={() => act([{ type: 'splitFormation', formationId: force.id }])}><b>{t('armySplit')}</b><small>{t('armySplitHint')}</small></button> : null}
      <button onClick={() => { useUIStore.getState().selectCountry(world.playerId); useUIStore.getState().openRoom('realm', 'military'); }}><b>{t('armyMore')}</b></button>
    </div>}
  </section>;
}
