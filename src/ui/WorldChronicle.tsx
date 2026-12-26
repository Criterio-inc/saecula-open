import {useState} from 'react';
import type {ReturnTypeOfCatalog} from './catalogTypes';
import {useUIStore} from './store';
import {dec,translate,type TextKey} from './i18n';
import {sendGame} from './gameBridge';
export function WorldChronicle({catalog}:{catalog:ReturnTypeOfCatalog}){
 const world=useUIStore((s)=>s.world),selected=useUIStore((s)=>s.selectedCountry),locale=useUIStore((s)=>s.locale);
 const t=(key:TextKey)=>translate(locale,key);if(!world)return null;
 const ai=world.ai,name=(id:string)=>catalog.countries.find((c)=>c.id===id)?.name[locale]??t('unresolved'),day=(date:string)=>new Intl.DateTimeFormat(locale==='sv'?'sv-SE':'en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${date}T00:00:00Z`));
 const inspected=selected&&selected!==world.playerId?ai.countries[selected]:null,events=world.diplomacy.history.filter((h)=>h.action==='declareWar'||h.action==='peace').slice(-8).reverse();
 return <section className="world-chronicle" data-testid="world-chronicle">
  {inspected&&<p className="realm-intention">{name(selected!)}: <strong>{t(`ai_intent_${inspected.intent}` as TextKey)}</strong></p>}
  <h3>{t('worldPulse')}</h3>
  <div className="situation-entries">{events.length?events.map((e,i)=><button key={`${e.date}:${i}`} onClick={()=>{const state=useUIStore.getState();state.selectCountry(e.actor);state.openRoom('realm','diplomacy');}}><span>{t(e.action==='peace'?'chroniclePeace':'chronicleWar')}</span><strong aria-hidden="true">{e.action==='peace'?'✦':'⚔'}</strong><small>{day(e.date)} · {name(e.actor)} – {name(e.target)}</small></button>):<p className="chronicle-quiet">{t('chronicleQuiet')}</p>}</div>
 </section>;
}

/** Datorns beslut, för den som vill se hur de andra rikena tänker. Ligger under felsökningen. */
export function AiInspector({catalog}:{catalog:ReturnTypeOfCatalog}){
 const world=useUIStore((s)=>s.world),selected=useUIStore((s)=>s.selectedCountry),locale=useUIStore((s)=>s.locale),[developer,setDeveloper]=useState(false),[filter,setFilter]=useState<'nearby'|'all'>('nearby'),[changing,setChanging]=useState(false);
 const t=(key:TextKey)=>translate(locale,key);if(!world)return null;
 async function changeMode(enabled:boolean,spectator:boolean){setChanging(true);try{await sendGame({type:'setAiMode',enabled,spectator});}finally{setChanging(false);}}
 const ai=world.ai,name=(id:string)=>catalog.countries.find((c)=>c.id===id)?.name[locale]??t('unresolved');
 const log=ai.log.filter((e)=>filter==='all'||e.countryId===(selected??world.playerId)).slice(-15).reverse();
 return <>
  <label><input type="checkbox" checked={developer} onChange={(e)=>setDeveloper(e.target.checked)}/>{t('showAiDecisions')}</label>{developer&&<>
   <p>{t('aiDeveloperNote')}</p><label><input aria-label={t('aiActive')} type="checkbox" checked={ai.enabled} disabled={changing} onChange={(e)=>void changeMode(e.target.checked,ai.spectator)}/>{t('aiActive')}</label>
   <label><input type="checkbox" checked={ai.spectator} disabled={changing} onChange={(e)=>void changeMode(ai.enabled,e.target.checked)}/>{t('aiSpectator')}</label>
   {changing&&<p role="status">{t('aiUpdating')}</p>}
   <label>{t('aiLogFilter')}<select aria-label={t('aiLogFilter')} value={filter} onChange={(e)=>setFilter(e.target.value as typeof filter)}><option value="nearby">{t('aiSelectedRealm')}</option><option value="all">{t('aiAllRealms')}</option></select></label>
   <p data-testid="ai-totals">{t('aiDecisions')}: {ai.totals.decisions.toLocaleString(locale)} · {t('aiOrders')}: {ai.totals.orders.toLocaleString(locale)} · {t('aiFailedOrders')}: {ai.totals.failedOrders.toLocaleString(locale)}</p>
   <div className="ai-decision-log" data-testid="ai-decision-log">{log.map((e)=><details key={e.id} data-ai-country={e.countryId} data-ai-action={e.action}><summary><span>{e.date} · {name(e.countryId)}</span><strong>{t(`ai_action_${e.action}` as TextKey)} <em>{dec(e.score,locale,1)}</em></strong></summary><dl>{e.reasons.map((r,i)=><div key={`${r.key}:${i}`}><dt>{t(`ai_reason_${r.key}` as TextKey)}</dt><dd>{r.value>=0?'+':''}{dec(r.value,locale,2)}</dd></div>)}</dl><p>{t('aiOrderResult')}: {e.result==='OK'?t('aiOrderAccepted'):e.result==='WAIT'?t('aiWait'):t(`error_${e.result}` as TextKey)}</p><pre>{e.order}</pre><h4>{t('aiAlternatives')}</h4>{e.candidates.map((c,i)=><p key={`${c.action}:${i}`}>{t(`ai_action_${c.action}` as TextKey)}: {dec(c.score,locale,1)}</p>)}</details>)}</div>
  </>}</>;
}
