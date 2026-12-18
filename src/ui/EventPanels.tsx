import {useEffect,useRef,useState} from 'react';
import {useUIStore} from './store';
import {translate,type TextKey} from './i18n';
import {eventsCatalog} from '../data/scenario';
import {eventChoiceQuote,pendingPlayerEvent,type EventChange} from '../sim/systems/events';
import {afterDays} from '../sim/systems/diplomacy/rules';
import {interiorScenario} from './InteriorPanels';
import {sendGame} from './gameBridge';
import type {ReturnTypeOfCatalog} from './catalogTypes';
import type {EventOption} from '../data/eventSchema';

function formatDate(date:string,locale:string){return new Intl.DateTimeFormat(locale,{dateStyle:'medium',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));}
function effectText(change:EventChange,date:string,locale:'sv'|'en'){
 const t=(k:TextKey)=>translate(locale,k),{effect:e,amount}=change,number=(n:number)=>`${n>0?'+':''}${new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(n)}`;
 if(e.kind==='modifier')return `${t(`modifier_${e.modifier}` as TextKey)} ${number(e.modifier==='acceptance'?amount:amount*100)}${e.modifier==='acceptance'?'':' %'} · ${t('eventUntil')} ${formatDate(afterDays(date,e.days),locale)}`;
 if(e.kind==='faith')return `${t('faithInstitution')}: ${t(e.religion as TextKey)} · ${t('origin_gameplay')}`;
 if(e.kind==='flag')return t(`eventFlag_${e.flag.replaceAll('-','_')}` as TextKey);
 if(e.kind==='power')return `${t(e.track)} ${number(amount)}${amount!==e.amount?` · ${t('eventCapApplied')}`:''}`;
 if(e.kind==='loyalty')return `${t(e.group)} · ${t('loyalty')} ${number(amount)}`;
 return `${t(e.kind==='money'?'treasury':e.kind as TextKey)} ${number(e.kind==='money'?amount/100:amount)}`;
}
function optionCost(option:EventOption,locale:'sv'|'en'){
 const t=(k:TextKey)=>translate(locale,k),parts=[];
 if(option.cost.coins)parts.push(`${(option.cost.coins/100).toLocaleString(locale)} ${t('coins')}`);
 for(const [kind,value] of Object.entries(option.cost.power))if(value)parts.push(`${value} ${t(kind as TextKey)}`);
 return parts.join(' · ')||t('eventNoCost');
}
export function EventWindow({catalog}:{catalog:ReturnTypeOfCatalog}){
 const world=useUIStore((s)=>s.world),locale=useUIStore((s)=>s.locale),open=useUIStore((s)=>s.eventOpen),setOpen=useUIStore((s)=>s.setEventOpen),dialog=useRef<HTMLDialogElement>(null),[busy,setBusy]=useState(false),lock=useRef(false);
 const instance=world?pendingPlayerEvent(world):undefined,event=eventsCatalog.events.find((e)=>e.id===instance?.eventId),t=(k:TextKey)=>translate(locale,k);
 useEffect(()=>{if(open&&instance){if(!dialog.current?.open)dialog.current?.showModal();}else if(dialog.current?.open)dialog.current.close();if(open&&!instance)setOpen(false);},[open,instance?.id,setOpen]);
 async function choose(optionId:string){if(!instance||lock.current)return;lock.current=true;setBusy(true);try{const result=await sendGame({type:'chooseEvent',instanceId:instance.id,optionId});if(result)setOpen(false);}finally{lock.current=false;setBusy(false);}}
 return <dialog ref={dialog} className="event-window" aria-labelledby="event-title" onCancel={()=>setOpen(false)} onClose={()=>setOpen(false)}>
  {world&&instance&&event&&<><header className="event-masthead"><span className="event-seal" aria-hidden="true">✧</span><span><small>{t(event.kind==='historical'?'eventHistorical':'eventOriginal')}</small><strong>{formatDate(instance.created,locale)}</strong></span><button aria-label={t('eventReadLater')} onClick={()=>setOpen(false)}>×</button></header>
   <div className="event-paper"><span className="eyebrow">{t('eventCouncil')}</span><h2 id="event-title">{t(event.titleKey as TextKey)}</h2><p className="event-narrative">{t(event.bodyKey as TextKey)}</p><p className="event-location">{t('eventAffected')}: {useUIStore.getState().map?.provinces.find((p)=>p.id===instance.provinceId)?.name[locale]??t('eventLostTarget')}</p>
   <p className="event-rule-note">{t('eventChoiceNote')}</p><div className="event-options">{event.options.map((option)=>{const q=eventChoiceQuote(world,interiorScenario(catalog),instance,option),cost=optionCost(option,locale),texts=q.changes.map((c)=>effectText(c,world.date,locale));return <article key={option.id} data-option-id={option.id}><h3>{t(option.titleKey as TextKey)}</h3><p className="event-cost">{cost}</p><ul>{texts.length?texts.map((text,i)=><li key={i}>{text}</li>):<li>{t('eventNoEffect')}</li>}</ul>{q.error&&<p className="event-unavailable">{t(`error_${q.error}` as TextKey)}</p>}<button disabled={busy||Boolean(q.error)} title={[cost,...texts].join('\n')} onClick={()=>void choose(option.id)}>{busy?t('interiorWorking'):t('eventChoose')}</button></article>;})}</div>
   {event.source.length>0&&<details className="event-sources"><summary>{t('eventHistoricalSources')}</summary><p>{t('eventHistoricalNote')}</p>{event.source.map((id)=>{const source=eventsCatalog.sources.find((s)=>s.id===id)!;return <a key={id} href={source.url} target="_blank" rel="noreferrer">{source.publisher} · {source.title} ↗</a>;})}</details>}
   <p className="event-rule-note">{t('eventWaits')}</p></div></>}
 </dialog>;
}
export function EventsPanel(){
 const world=useUIStore((s)=>s.world),selected=useUIStore((s)=>s.selectedCountry),locale=useUIStore((s)=>s.locale),t=(k:TextKey)=>translate(locale,k);if(!world)return null;
 const id=selected??world.playerId,waiting=world.events.pending.find((e)=>e.countryId===id),active=world.events.active.filter((e)=>e.countryId===id),history=world.events.history.filter((e)=>e.countryId===id).slice(-12).reverse();
 return <section className="council-panel events-panel" data-testid="events-panel"><div className="council-heading"><span className="eyebrow">{t('events')}</span><h2>{t('eventPanelHeading')}</h2><p>{t('eventPanelNote').replace('{count}',String(eventsCatalog.events.length))}</p></div>
  {waiting?<article className="event-invitation"><span aria-hidden="true">✧</span><h3>{t(eventsCatalog.events.find((e)=>e.id===waiting.eventId)!.titleKey as TextKey)}</h3><p>{t('eventWaits')}</p>{waiting.countryId===world.playerId&&!world.ai.spectator&&<button onClick={()=>useUIStore.getState().setEventOpen(true)}>{t('eventOpen')}</button>}</article>:<p className="quiet-state">{t('eventNoPending')}</p>}
  <h3>{t('eventActiveEffects')}</h3>{active.length?active.map((a)=>{const e=eventsCatalog.events.find((e)=>e.id===a.eventId)!,effect=e.options.find((o)=>o.id===a.optionId)!.effects[a.effectIndex]!;return <article className="event-active" key={a.id}><strong>{t(e.titleKey as TextKey)}</strong><p>{effectText({effect,amount:effect.kind==='modifier'?effect.amount:0},a.started,locale)}</p></article>;}):<p>{t('eventNoActive')}</p>}
  <h3>{t('eventPastChoices')}</h3>{history.length?history.map((h)=>{const event=eventsCatalog.events.find((e)=>e.id===h.eventId)!,option=event.options.find((o)=>o.id===h.optionId);return <details className="event-history" key={h.instanceId}><summary><small>{formatDate(h.date,locale)} · {t(h.ai?'eventAiChoice':'eventYourChoice')}</small><strong>{t(event.titleKey as TextKey)}</strong></summary><p>{option?t(option.titleKey as TextKey):t('unresolved')}</p>{h.ai&&<><p>{t('eventAiUtility')}</p><dl>{h.alternatives.map((a)=><div key={a.optionId}><dt>{t(event.options.find((o)=>o.id===a.optionId)!.titleKey as TextKey)}</dt><dd>{a.available?a.score.toFixed(2):t('eventUnavailable')}{a.available&&<details><summary>{t('eventScoreBreakdown')}</summary>{a.reasons.map((r)=><p key={r.key}>{t(r.key)}: {r.value>0?'+':''}{r.value.toFixed(2)}</p>)}</details>}</dd></div>)}</dl></>}</details>;}):<p>{t('eventNoHistory')}</p>}
 </section>;
}
