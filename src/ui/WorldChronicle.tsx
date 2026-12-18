import {IncomingOffers} from './IncomingOffers';
import {useState} from 'react';
import type {ReturnTypeOfCatalog} from './catalogTypes';
import {useUIStore} from './store';
import {translate,type TextKey} from './i18n';
import {sendGame} from './gameBridge';
export function WorldChronicle({catalog}:{catalog:ReturnTypeOfCatalog}){
 const world=useUIStore((s)=>s.world),selected=useUIStore((s)=>s.selectedCountry),locale=useUIStore((s)=>s.locale),[developer,setDeveloper]=useState(false),[expanded,setExpanded]=useState(false),[filter,setFilter]=useState<'nearby'|'all'>('nearby'),[changing,setChanging]=useState(false);
 const t=(key:TextKey)=>translate(locale,key);if(!world)return null;
 async function changeMode(enabled:boolean,spectator:boolean){setChanging(true);try{await sendGame({type:'setAiMode',enabled,spectator});}finally{setChanging(false);}}
 const ai=world.ai,actor=world.playerId,name=(id:string)=>catalog.countries.find((c)=>c.id===id)?.name[locale]??t('unresolved');
 const inspected=selected?ai.countries[selected]:null,events=world.diplomacy.history.filter((h)=>h.action==='declareWar'||h.action==='peace').slice(-5).reverse();
 const log=ai.log.filter((e)=>filter==='all'||e.countryId===(selected??actor)).slice(-15).reverse();
 return <section className="world-chronicle" data-testid="world-chronicle"><IncomingOffers catalog={catalog}/>
  <div className="world-pulse"><span className={`pulse-light ${ai.enabled?'active':''}`} aria-hidden="true"/><div><span className="eyebrow">{t('worldPulse')}</span><h2>{t(ai.enabled?'worldIsAlive':'worldIsStill')}</h2></div><button aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>{t(expanded?'chronicleHide':'chronicleOpen')} <span aria-hidden="true">{expanded?'−':'+'}</span></button></div>
  {expanded&&<div className="world-chronicle-content">
   <p>{t('aiNormalRules')}</p>
   {selected&&inspected&&<article className="realm-intention"><span>{name(selected)}</span><strong>{t(selected===actor&&!ai.spectator?'aiYourDecisions':`ai_intent_${inspected.intent}` as TextKey)}</strong><p>{t(inspected.homeSource==='capital'?'aiKnownHome':inspected.homeSource==='model'?'aiModelHome':'aiNoHome')}{inspected.home?` · ${useUIStore.getState().map?.provinces.find((p)=>p.id===inspected.home)?.name[locale]??t('unresolved')}`:''}</p>{inspected.lastDecision&&<small>{t('aiLastAssessment')}: {inspected.lastDecision}</small>}</article>}
   <div className="chronicle-events">{events.length?events.map((e,i)=><button key={`${e.date}:${i}`} onClick={()=>{const state=useUIStore.getState();state.selectCountry(e.actor);state.setCountryTab('diplomacy');}}><span className="chronicle-event-mark" aria-hidden="true">{e.action==='peace'?'✦':'⚑'}</span><span><small>{e.date} · {t(e.action==='peace'?'chroniclePeace':'chronicleWar')}</small><strong>{name(e.actor)} · {name(e.target)}</strong></span></button>):<p className="chronicle-quiet">{t('chronicleQuiet')}</p>}</div>
  </div>}
  <details className="developer-tools"><summary>{t('developerTools')}</summary><label><input type="checkbox" checked={developer} onChange={(e)=>setDeveloper(e.target.checked)}/>{t('showAiDecisions')}</label>{developer&&<>
   <p>{t('aiDeveloperNote')}</p><label><input aria-label={t('aiActive')} type="checkbox" checked={ai.enabled} disabled={changing} onChange={(e)=>void changeMode(e.target.checked,ai.spectator)}/>{t('aiActive')}</label>
   <label><input type="checkbox" checked={ai.spectator} disabled={changing} onChange={(e)=>void changeMode(ai.enabled,e.target.checked)}/>{t('aiSpectator')}</label>
   {changing&&<p role="status">{t('aiUpdating')}</p>}
   <label>{t('aiLogFilter')}<select aria-label={t('aiLogFilter')} value={filter} onChange={(e)=>setFilter(e.target.value as typeof filter)}><option value="nearby">{t('aiSelectedRealm')}</option><option value="all">{t('aiAllRealms')}</option></select></label>
   <p data-testid="ai-totals">{t('aiDecisions')}: {ai.totals.decisions.toLocaleString(locale)} · {t('aiOrders')}: {ai.totals.orders.toLocaleString(locale)} · {t('aiFailedOrders')}: {ai.totals.failedOrders.toLocaleString(locale)}</p>
   <div className="ai-decision-log" data-testid="ai-decision-log">{log.map((e)=><details key={e.id} data-ai-country={e.countryId} data-ai-action={e.action}><summary><span>{e.date} · {name(e.countryId)}</span><strong>{t(`ai_action_${e.action}` as TextKey)} <em>{e.score.toFixed(1)}</em></strong></summary><dl>{e.reasons.map((r,i)=><div key={`${r.key}:${i}`}><dt>{t(`ai_reason_${r.key}` as TextKey)}</dt><dd>{r.value>=0?'+':''}{r.value.toFixed(2)}</dd></div>)}</dl><p>{t('aiOrderResult')}: {e.result==='OK'?t('aiOrderAccepted'):e.result==='WAIT'?t('aiWait'):t(`error_${e.result}` as TextKey)}</p><pre>{e.order}</pre><h4>{t('aiAlternatives')}</h4>{e.candidates.map((c,i)=><p key={`${c.action}:${i}`}>{t(`ai_action_${c.action}` as TextKey)}: {c.score.toFixed(1)}</p>)}</details>)}</div>
  </>}</details>
 </section>;
}
