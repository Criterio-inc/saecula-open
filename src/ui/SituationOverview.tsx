import {RealmDesk,openRealmPanel} from './RealmDesk';
import {RealmGoals} from './RealmGoals';
import {pendingPlayerEvent} from '../sim/systems/events';
import {activeRebellions} from '../sim/systems/interior/rules';
import {useState} from 'react';
import type {ReturnTypeOfCatalog} from './catalogTypes';
import {useUIStore} from './store';
import {translate,type TextKey} from './i18n';
import {activeWars} from '../sim/systems/diplomacy/rules';
import {balance} from '../data/scenario';
import {DemoJourney} from './DemoJourney';

function OverviewMark({kind}:{kind:'forces'|'diplomacy'|'wars'}){
 return <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14"/>{kind==='forces'?<path d="M9 7h14v10c0 5-7 9-7 9s-7-4-7-9Z M16 8v15 M11 13h10"/>:kind==='diplomacy'?<path d="M6 10h20v14H6Z M6 10l10 8 10-8 M10 6h12"/>:<path d="M8 6l17 20 M24 6 7 26 M5 21l6 5 M21 26l6-5"/>}</svg>;
}
export function SituationOverview({catalog}:{catalog:ReturnTypeOfCatalog}){
 const world=useUIStore((s)=>s.world),locale=useUIStore((s)=>s.locale),[section,setSection]=useState<'forces'|'diplomacy'|'wars'|null>(null);
 const guide=useUIStore(s=>s.demoJourney);
 const t=(key:TextKey)=>translate(locale,key);
 if(!world)return null;
 const actor=world.playerId,name=(id:string)=>catalog.countries.find((c)=>c.id===id)?.name[locale]??t('unresolved');
 if(!actor)return <section className="situation-intro" aria-label={t('realmOverview')}><span className="eyebrow">{t('realmOverview')}</span><h2>{t('overviewOpening')}</h2><p>{t('overviewChooseRealm')}</p><button className="intro-choose-realm" onClick={()=>{const picker=document.getElementById('country-picker');picker?.scrollIntoView({block:'center'});picker?.focus({preventScroll:true});}}>{t('inspectorChooseRealm')} <span aria-hidden="true">↗</span></button></section>;
 const waitingEvent=pendingPlayerEvent(world);
 const forces=Object.values(world.military.formations).filter((f)=>f.owner===actor),wars=activeWars(world).filter((w)=>w.attackers.includes(actor)||w.defenders.includes(actor));
 const missions=world.diplomacy.missions.filter((m)=>m.actor===actor),offers=world.diplomacy.peaceOffers.filter((p)=>p.to===actor),coalition=world.diplomacy.coalitions[actor]??[],c=world.countries[actor]!;
 const rebellions=activeRebellions(world,actor),interior=world.interior.countries[actor]!;
 const powers=Object.entries(c.power).filter(([,value])=>value>=balance.powerCap);
 const openPanel=openRealmPanel;
 const learning=guide?.open&&guide.playerId===actor&&guide.fingerprint===world.fingerprint&&guide.seed===world.seed&&!world.military.exercise;
 return <section className="situation-overview" data-testid="situation-overview" aria-label={t('realmOverview')}>
  {learning?<DemoJourney/>:<><RealmGoals catalog={catalog}/><RealmDesk catalog={catalog}/></>}<div className="situation-heading"><span className="eyebrow">{t('realmOverview')}</span><span>{world.paused?t('overviewPaused'):t('overviewTimeMoves')}</span></div>
  {waitingEvent&&<button className="event-notice" onClick={()=>useUIStore.getState().setEventOpen(true)}><span aria-hidden="true">✧</span><span><strong>{t('eventDecisionWaiting')}</strong><small>{t('eventOpenConsequences')}</small></span><span aria-hidden="true">↗</span></button>}
  <div className="situation-cards">{(['forces','diplomacy','wars'] as const).map((kind)=>{
   const count=kind==='forces'?forces.length:kind==='diplomacy'?missions.length:wars.length;
   return <button key={kind} aria-expanded={section===kind} aria-controls="situation-details" onClick={()=>setSection(section===kind?null:kind)}><OverviewMark kind={kind}/><span><small>{t(`overview_${kind}` as TextKey)}</small><strong>{count}</strong><em>{t(kind==='forces'?'overviewForcesHint':kind==='diplomacy'?'overviewDiplomacyHint':wars.length?'overviewWarsHint':'overviewPeaceHint')}</em></span><span className="situation-arrow" aria-hidden="true">{section===kind?'−':'+'}</span></button>;
  })}</div>
  {(c.stability<0||rebellions.length>0||interior.mission||interior.culturalProgram||offers.length>0||world.ai.peaceOffers.some((p)=>p.to===actor)||world.ai.diplomaticOffers.some((p)=>p.to===actor)||coalition.length>0||powers.length>0)&&<div className="situation-notices" aria-label={t('overviewAttention')}>
   {rebellions.length>0&&<button onClick={()=>openPanel('politics')}>⚑ {t('activeRebellions')} · {rebellions.length}</button>}
   {interior.mission&&<button onClick={()=>openPanel('religion')}>✧ {t('mission')} · {interior.mission.remainingMonths.toFixed(1)} {t('monthsRemaining')}</button>}
   {interior.culturalProgram&&<button onClick={()=>openPanel('culture')}>◇ {t('culturalProgram')} · {interior.culturalProgram.remainingMonths} {t('monthsRemaining')}</button>}
   {(world.ai.peaceOffers.some((p)=>p.to===actor)||world.ai.diplomaticOffers.some((p)=>p.to===actor))&&<button onClick={()=>document.querySelector('[data-testid="incoming-offers"]')?.scrollIntoView({block:'nearest'})}>✉ {t('incomingOffers')}</button>}
   {c.treasury>=0&&c.stability<0&&<button onClick={()=>openPanel('government')}>{t('deskStabilityWarning')} · {c.stability}</button>}
   {offers.length>0&&<button onClick={()=>{openPanel('diplomacy');setSection('wars');}}><span aria-hidden="true">✉</span>{t('overviewPeaceOffers').replace('{count}',String(offers.length))}</button>}
   {coalition.length>0&&<button onClick={()=>openPanel('diplomacy')}><span aria-hidden="true">⚑</span>{t('overviewCoalition').replace('{count}',String(coalition.length))}</button>}
   {powers.length>0&&<button title={powers.map(([kind])=>t(kind as TextKey)).join(', ')} onClick={()=>openPanel('technology')}><span aria-hidden="true">◇</span>{t('overviewPowerCap')}</button>}
  </div>}
  {section&&<div id="situation-details" className="situation-details">
   <div className="situation-detail-heading"><h3>{t(`overview_${section}` as TextKey)}</h3><button onClick={()=>setSection(null)} aria-label={t('overviewClose')}>×</button></div>
   {section==='forces'?<>{forces.length===0?<p>{t('overviewNoForces')}</p>:<div className="situation-entries">{forces.map((f)=><button key={f.id} onClick={()=>{const state=useUIStore.getState();state.selectFormation(f.id);state.selectCountry(f.owner);state.focusLocation(f.location);}}><span>{t(f.kind)} {f.id.slice(1)}</span><strong>{f.units.reduce((sum,u)=>sum+u.strength,0).toLocaleString(locale)}</strong><small>{f.recruitDays?`${t('overviewRecruiting')} · ${f.recruitDays} ${t('days')}`:f.remainingDays?`${t('overviewMarching')} · ${f.remainingDays} ${t('days')}`:t('overviewReady')}</small></button>)}</div>}<button className="situation-action" onClick={()=>openPanel('military')}>{t('overviewOpenMilitary')} <span aria-hidden="true">↗</span></button></>:
   section==='diplomacy'?<>{missions.length===0?<p>{t('overviewNoMissions')}</p>:<div className="situation-entries">{missions.map((m)=><button key={m.id} onClick={()=>{useUIStore.getState().selectCountry(m.target);useUIStore.getState().setCountryTab('diplomacy');}}><span>{name(m.target)}</span><strong>{m.remaining} {t('days')}</strong><small>{t(`dip_${m.action}` as TextKey)}</small></button>)}</div>}<button className="situation-action" onClick={()=>openPanel('diplomacy')}>{t('overviewOpenDiplomacy')} <span aria-hidden="true">↗</span></button></>:
   <>{wars.length===0?<p>{t('overviewNoWars')}</p>:<div className="situation-entries">{wars.map((w)=><button key={w.id} onClick={()=>{const state=useUIStore.getState();state.selectCountry(w.attacker===actor?w.defender:w.attacker);state.setCountryTab('diplomacy');}}><span>{name(w.attacker)} · {name(w.defender)}</span><strong title={t('warScoreNote')}>{w.score>=0?'+':''}{w.score}</strong><small>{w.days} {t('days')} · {t('occupations')}: {w.occupations.length}</small></button>)}</div>}<p className="situation-detail-note">{t('overviewWarPerspective')}</p></>}
  </div>}
 </section>;
}
