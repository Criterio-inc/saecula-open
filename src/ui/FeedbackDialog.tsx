import {saveFile} from './desktop';
import {useEffect,useEffectEvent,useMemo,useRef,useState} from 'react';
import type {ReturnTypeOfCatalog} from './catalogTypes';
import type {World} from '../data/worldSchema';
import {useUIStore} from './store';
import {sendGame} from './gameBridge';
import {translate,type TextKey} from './i18n';
import {feedbackConfig,feedbackKinds,feedbackReport,feedbackTextLimit,type FeedbackContext,type FeedbackKind} from './feedbackReport';

export function FeedbackDialog({name,catalog}:{name:string;catalog:ReturnTypeOfCatalog}){
 const open=useUIStore(s=>s.feedbackOpen),locale=useUIStore(s=>s.locale);
 const dialog=useRef<HTMLDialogElement>(null),hasDraft=useRef(false),returnFocus=useRef<HTMLElement|null>(null);
 const [message,setMessage]=useState(''),[kind,setKind]=useState<FeedbackKind>('other'),[includeContext,setIncludeContext]=useState(true);
 const [context,setContext]=useState<FeedbackContext|null>(null),[preparing,setPreparing]=useState(false),[pauseFailed,setPauseFailed]=useState(false),[status,setStatus]=useState<TextKey|null>(null);
 const t=(key:TextKey)=>translate(locale,key);
 function capture(world:World|null):FeedbackContext{
  const state=useUIStore.getState(),country=catalog.countries.find(c=>c.id===world?.playerId),province=state.map?.provinces.find(p=>p.id===state.selectedProvince);
  return {date:world?.date??null,country:country?`${country.name[state.locale]} (${country.id})`:null,province:province?`${province.name[state.locale]} (${province.id})`:null,seed:world?.seed??null,customRules:state.campaignLabel};
 }
 const prepare=useEffectEvent(async(isActive:()=>boolean)=>{
  const preserve=hasDraft.current&&context!==null,state=useUIStore.getState();
  setPreparing(true);let world=state.world,failed=false;
  if(world&&!world.paused){const snapshot=await sendGame({type:'timeControl',paused:true});failed=!snapshot?.world?.paused;world=snapshot?.world??useUIStore.getState().world;}
  if(isActive()){if(!preserve)setContext(capture(world));setPauseFailed(failed);setPreparing(false);}
 });
 useEffect(()=>{
  if(!open){
   dialog.current?.close();
   if(returnFocus.current){const target=returnFocus.current.isConnected&&returnFocus.current.getClientRects().length?returnFocus.current:[...document.querySelectorAll<HTMLElement>('[data-feedback-trigger]')].find(element=>element.getClientRects().length);target?.focus({preventScroll:true});returnFocus.current=null;}
   return;
  }
  returnFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  dialog.current?.showModal();dialog.current?.querySelector<HTMLTextAreaElement>('#feedback-message')?.focus();setStatus(null);let active=true;
  void prepare(()=>active);return ()=>{active=false;};
 },[open]);
 const report=useMemo(()=>feedbackReport(name,locale,kind,message,includeContext?context:null),[name,locale,kind,message,includeContext,context]),ready=message.trim().length>0&&!preparing;
 function close(){useUIStore.getState().setFeedbackOpen(false);}
 function clear(){setMessage('');hasDraft.current=false;setKind('other');setStatus(null);setContext(capture(useUIStore.getState().world));dialog.current?.querySelector<HTMLTextAreaElement>('#feedback-message')?.focus();}
 async function copy(){try{await navigator.clipboard.writeText(report.body);setStatus('feedbackCopied');}catch{setStatus('feedbackCopyFailed');}}
 async function download(){
  if(await saveFile(`${name.replace(/[^a-z0-9-]/gi,'-')}-feedback.txt`,new TextEncoder().encode(report.body),'text/plain;charset=utf-8'))setStatus('feedbackDownloaded');
 }
 return <dialog ref={dialog} className="campaign-dialog feedback-dialog" aria-labelledby="feedback-title" aria-describedby="feedback-intro" onCancel={event=>{event.preventDefault();close();}} onClose={close}>
  <header><span className="eyebrow">{name} · {t('feedbackEyebrow')}</span><h2 id="feedback-title">{t('feedbackTitle')}</h2><button aria-label={t('closeDetails')} onClick={close}>×</button></header>
  <div className="campaign-dialog-body">
   <p id="feedback-intro">{t('feedbackIntro')}</p>
   <label className="feedback-field">{t('feedbackKind')}<select value={kind} onChange={e=>{setKind(e.target.value as FeedbackKind);setStatus(null);}}>{feedbackKinds.map(value=><option key={value} value={value}>{t(`feedbackKind_${value}`)}</option>)}</select></label>
   <label className="feedback-field" htmlFor="feedback-message">{t('feedbackMessage')}</label><p id="feedback-message-help" className="feedback-hint">{t('feedbackMessageHint')}</p>
   <textarea id="feedback-message" rows={6} maxLength={feedbackTextLimit} value={message} aria-describedby="feedback-message-help feedback-draft-note" onChange={e=>{setMessage(e.target.value);hasDraft.current=e.target.value.trim().length>0;setStatus(null);}}/>
   <div className="feedback-draft-row"><small id="feedback-draft-note">{t('feedbackDraftNote')}</small><span>{message.length.toLocaleString(locale)} / {feedbackTextLimit.toLocaleString(locale)}</span></div>
   <label className="feedback-context-choice"><input type="checkbox" checked={includeContext} onChange={e=>{setIncludeContext(e.target.checked);setStatus(null);}}/><span>{t('feedbackIncludeContext')}<small>{t('feedbackContextHint')}</small></span></label>
   <details className="feedback-preview"><summary>{t('feedbackPreview')}</summary><label className="feedback-field" htmlFor="feedback-report">{t('feedbackReportLabel')}</label><textarea id="feedback-report" rows={9} readOnly value={report.body}/></details>
   <div className="feedback-recipient"><small>{t('feedbackRecipient')}</small><strong>{feedbackConfig.recipient}</strong></div>
   <p className="feedback-delivery-note">{t('feedbackDeliveryNote')}</p>
   {preparing&&<p role="status">{t('feedbackPreparing')}</p>}{pauseFailed&&<p role="status">{t('feedbackPauseFailed')}</p>}
   {ready&&!report.href&&<p className="feedback-long-note">{t('feedbackLongMessage')}</p>}
   <div className="feedback-actions">{ready&&report.href?<a className="primary-action" href={report.href} onClick={()=>setStatus('feedbackMailNotice')}>{t('feedbackOpenMail')} ↗</a>:<button className="primary-action" disabled>{t('feedbackOpenMail')} ↗</button>}<button disabled={!ready} onClick={()=>void copy()}>{t('feedbackCopy')}</button><button disabled={!ready} onClick={download}>{t('feedbackDownload')}</button></div>
   <p className="feedback-status" role="status">{status?t(status):!message.trim()?t('feedbackWriteFirst'):'\u00a0'}</p>
   <footer><button disabled={!message} onClick={clear}>{t('feedbackClear')}</button><button onClick={close}>{t('feedbackReturn')}</button></footer>
  </div>
 </dialog>;
}
