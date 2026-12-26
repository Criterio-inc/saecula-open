// Hovet: härskaren, arvingen, unionen, påbuden och regentlängden.
import { useState } from 'react';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import { rulerCatalog } from '../data/scenario';
import { crownPartners, personOf } from '../sim/systems/court/people';
import { LEAVE_POWER } from '../sim/systems/court/union';
import { Icon, type IconName } from './icons';
import { dec, translate, type TextKey } from './i18n';
import { Portrait } from './Portrait';
import { personView, rulerOf, titleKey, type RulerView } from './rulers';
import { sendGame } from './gameBridge';
import { useUIStore } from './store';

const TRACKS = ['administration', 'diplomacy', 'military'] as const, ICONS: Record<(typeof TRACKS)[number], IconName> = { administration: 'quill', diplomacy: 'hands', military: 'swords' };
type T = (key: TextKey) => string;
const ageText = (p: RulerView, t: T) => (p.age ? t('courtAge').replace('{age}', p.age[0] === p.age[1] ? String(p.age[0]) : `${p.age[0]}–${p.age[1]}`) : t('courtAgeUnknown'));
function Skills({ person, t }: { person: RulerView; t: T }) {
  return <ul className="court-skills" title={t('courtSkillsTip')}>{TRACKS.map((k) => <li key={k} aria-label={`${t(k)}: ${t('courtSkill').replace('{value}', String(person.skills[k]))}`}><Icon name={ICONS[k]} /><span aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} className={i < person.skills[k] ? 'is-on' : ''} />)}</span></li>)}</ul>;
}

export function CourtHead({ countryId, catalog }: { countryId: string; catalog: ReturnTypeOfCatalog }) {
  const world = useUIStore((s) => s.world), locale = useUIStore((s) => s.locale), t: T = (k) => translate(locale, k), [asking, setAsking] = useState(false);
  const record = catalog.countries.find((c) => c.id === countryId), country = world?.countries[countryId]; if (!world || !record || !country || !rulerCatalog.court) return null;
  const ruler = rulerOf(world, countryId, record.color), heir = country.heirId ? personView(world, countryId, country.heirId, record.color, 'heir') : null, regent = country.regentId ? personView(world, countryId, country.regentId, '#5b5247', 'regent') : null;
  const partners = crownPartners(world, { countries: catalog.countries }, countryId), name = (id: string) => catalog.countries.find((c) => c.id === id)?.name[locale] ?? id, senior = rulerCatalog.court.unions[record.union ?? '']?.senior;
  const mine = world.playerId === countryId, atWar = Object.values(world.diplomacy.wars).some((w) => !w.ended && [...w.attackers, ...w.defenders].includes(countryId)), hereditary = ['feudal-monarchy', 'administrative-monarchy'].includes(country.government ?? '');
  const list = partners.map(name), realms = list.length > 1 ? `${list.slice(0, -1).join(', ')} ${locale === 'sv' ? 'och' : 'and'} ${list.at(-1)}` : list[0] ?? '';
  return <section className="court" aria-label={t('courtHeading')}>
    <div className="court-ruler">{ruler.sitter && <Portrait sitter={ruler.sitter} size={116} label={ruler.name?.[locale]} />}
      <div><span className="eyebrow">{t(titleKey(ruler.title, ruler.female))}</span><h3>{ruler.name?.[locale] ?? t('throneEmpty')}</h3>
        <p title={t(ruler.historical ? 'courtKnownPerson' : 'courtOwnPerson')}>{ageText(ruler, t)}{ruler.dynasty && ` · ${t('courtHouse').replace('{house}', ruler.dynasty)}`}</p><Skills person={ruler} t={t} /></div></div>
    {regent && <div className="court-second">{regent.sitter && <Portrait sitter={regent.sitter} size={52} />}<p><b>{regent.name?.[locale]}</b><small>{t('courtRegent').replace('{name}', ruler.name?.[locale] ?? '')}</small></p></div>}
    {heir ? <div className="court-second">{heir.sitter && <Portrait sitter={heir.sitter} size={52} />}<p><small>{t('courtHeir')}</small><b>{heir.name?.[locale]}</b><small>{ageText(heir, t)}</small></p><Skills person={heir} t={t} /></div> : <p className="court-note">{t(hereditary ? 'courtNoHeir' : 'courtChosen')}</p>}
    {partners.length > 0 && senior && <div className="court-union"><h4>{t('unionHeading')}</h4><p>{t('unionBody').replace('{king}', ruler.name?.[locale] ?? '').replace('{realms}', realms)}</p>
      {mine && (senior === countryId ? <p className="court-note">{t('unionSenior')}</p> : asking ? <div className="court-ask" role="alertdialog" aria-label={t('unionLeaveAsk')}><p>{t('unionLeaveAsk')}</p><button className="is-primary" onClick={() => { setAsking(false); void sendGame({ type: 'leaveUnion' }); }}>{t('unionLeaveYes')}</button><button autoFocus onClick={() => setAsking(false)}>{t('unionLeaveNo')}</button></div>
        : <><button disabled={atWar || country.power.diplomacy < LEAVE_POWER} onClick={() => setAsking(true)}>{t('unionLeave')}<small className="action-cost">{LEAVE_POWER} {t('diplomacy')}</small></button><p className="court-note">{atWar ? t('unionLeaveWar') : t('unionLeaveTip').replace('{power}', String(LEAVE_POWER)).replace('{senior}', name(senior))}</p></>)}</div>}
  </section>;
}

export function Decrees({ countryId }: { countryId: string }) {
  const world = useUIStore((s) => s.world), locale = useUIStore((s) => s.locale), t: T = (k) => translate(locale, k), country = world?.countries[countryId], court = rulerCatalog.court; if (!world || !country || !court) return null;
  const active = (world.court.decrees[countryId] ?? []).filter((d) => d.expires > world.date), mine = world.playerId === countryId; if (!mine && !active.length) return null;
  const until = (date: string) => t('decreeUntil').replace('{date}', new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)));
  return <section className="court-decrees" aria-label={t('decreeHeading')}><h3>{t('decreeHeading')}</h3><p className="court-note">{t('decreeIntro')}</p>
    <div className="decree-list">{court.decrees.filter((d) => mine || active.some((a) => a.id === d.id)).map((d) => {
      const running = active.find((a) => a.id === d.id), busy = !running && active.some((a) => court.decrees.find((o) => o.id === a.id)?.track === d.track), key = `decree_${d.id.replaceAll('-', '_')}`;
      return <article key={d.id} className={running ? 'is-active' : ''}><h4><Icon name={ICONS[d.track]} />{t(key as TextKey)}</h4><p>{t(`${key}_body` as TextKey)}</p>
        <p className="decree-effect">{Object.entries(d.effects).map(([m, v]) => m === 'unrest' ? `${t('unrest')} ${dec(-v, locale, 2)} ${t('monthly')}` : `${t(`modifier_${m}` as TextKey)} +${Math.round(v * 100)} %`).join(' · ')}</p>
        {running ? <small>{until(running.expires)}</small> : mine && <button disabled={busy || country.power[d.track] < d.power} title={busy ? t('decreeBusy') : undefined} onClick={() => void sendGame({ type: 'enactDecree', decreeId: d.id })}>{t('decreeEnact')}<small className="action-cost">{d.power} {t(d.track)}</small></button>}</article>;
    })}</div></section>;
}

export function RulerLine({ countryId, color }: { countryId: string; color: string }) {
  const world = useUIStore((s) => s.world), locale = useUIStore((s) => s.locale), t: T = (k) => translate(locale, k), line = world?.court.line[countryId] ?? []; if (!world || line.length < 2) return null;
  return <details className="source-details court-line" open={line.length < 6}><summary>{t('courtLine')} ({line.length})</summary><ol>{line.map((l) => { const p = personOf(world, rulerCatalog, l.id), view = personView(world, countryId, l.id, color); return <li key={l.id}>{view.sitter && <Portrait sitter={view.sitter} size={40} />}<span><b>{p?.name[locale] ?? t('unresolved')}</b><small>{t('courtSince').replace('{date}', l.since.slice(0, 4))}</small></span></li>; })}</ol></details>;
}
