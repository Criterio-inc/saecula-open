import {useRef,useState} from 'react';
import {useUIStore} from './store';
import {translate,type TextKey} from './i18n';
import {openRealmPanel} from './RealmDesk';
import {DevelopmentDecision} from './DevelopmentDecision';
import {sendGame} from './gameBridge';
import {daysInMonth} from '../sim/calendar';
import {pendingPlayerEvent} from '../sim/systems/events';
import {saveCampaign} from './campaign';

export const demoRealms=['sweden','france','venice'] as const;
const chapters=['budget','investment','people','month','save'] as const;

/** Session-only learning aid. All game changes use ordinary worker commands. */
export async function openDemoJourney(){
 const snapshot=await sendGame({type:'timeControl',paused:true});
 const world=snapshot?.world;if(!world?.playerId||world.military.exercise)return;
 const state=useUIStore.getState(),previous=state.demoJourney;
 const same=previous?.playerId===world.playerId&&previous.fingerprint===world.fingerprint&&previous.seed===world.seed;
 state.setDemoJourney(same?{...previous,open:true,collapsed:false}:{playerId:world.playerId,fingerprint:world.fingerprint,seed:world.seed,startDate:world.date,step:0,visited:false,open:true,collapsed:false});
 requestAnimationFrame(()=>{const panel=document.querySelector<HTMLElement>('[data-testid="demo-journey"]');panel?.scrollIntoView({block:'start'});panel?.querySelector<HTMLElement>('h2')?.focus({preventScroll:true});});
}

export function DemoJourney(){
 const guide=useUIStore(s=>s.demoJourney),world=useUIStore(s=>s.world),map=useUIStore(s=>s.map),locale=useUIStore(s=>s.locale);
 const [review,setReview]=useState<string|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState<TextKey|null>(null),lock=useRef(false),reviewTrigger=useRef<HTMLButtonElement>(null);
 const t=(key:TextKey)=>translate(locale,key);
 if(!guide?.open||!world?.playerId||world.military.exercise||guide.playerId!==world.playerId||guide.fingerprint!==world.fingerprint||guide.seed!==world.seed)return null;
 const chapter=chapters[guide.step],province=map?.provinces.find(p=>p.kind==='land'&&world.ownership[p.id]===world.playerId&&world.provinces[p.id]?.development);
 const monthPassed=world.date.slice(0,7)>guide.startDate.slice(0,7),event=pendingPlayerEvent(world),finished=guide.step>=chapters.length;
 const canContinue=chapter==='month'?monthPassed:guide.visited;
 function update(value:Partial<NonNullable<typeof guide>>){const latest=useUIStore.getState().demoJourney;if(latest)useUIStore.getState().setDemoJourney({...latest,...value});}
 function mark(){update({visited:true});}
 async function run(task:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setNotice(null);try{await task();}catch{setNotice('demoActionFailed');}finally{lock.current=false;setBusy(false);}}
 function inspect(){
  if(chapter==='budget'){openRealmPanel('economy');mark();}
  else if(chapter==='investment'&&province){const state=useUIStore.getState();state.selectProvince(province.id);state.focusLocation(province.id);setReview(province.id);}
  else if(chapter==='people'){openRealmPanel('trade');mark();}
  else if(chapter==='month')void run(async()=>{
   const paused=await sendGame({type:'timeControl',paused:true});if(!paused?.world)throw new Error('NO_WORLD');
   const [year,month,day]=paused.world.date.split('-').map(Number) as [number,number,number];
   const result=await sendGame({type:'advanceDays',days:daysInMonth(year,month)-day+1});if(!result)throw new Error('COMMAND_FAILED');
  });
  else if(chapter==='save')void run(async()=>{await saveCampaign(t('demoSaveName'));mark();setNotice('demoSaved');});
 }
 return <section className={`demo-journey${guide.collapsed?' is-collapsed':''}`} data-testid="demo-journey" aria-labelledby="demo-journey-title">
  <header><div><span className="eyebrow">{t('demoEyebrow')}</span><h2 id="demo-journey-title" tabIndex={-1}>{t(finished?'demoFinishedTitle':'demoJourneyTitle')}</h2></div><button className="demo-minimize" aria-expanded={!guide.collapsed} onClick={()=>update({collapsed:!guide.collapsed})}>{t(guide.collapsed?'demoExpand':'demoMinimize')}</button></header>
  {!guide.collapsed&&<>
   <ol className="demo-progress" aria-label={t('demoProgress')}>{chapters.map((item,index)=><li key={item} aria-current={index===guide.step?'step':undefined} className={index<guide.step?'is-complete':''}><span aria-hidden="true">{index<guide.step?'✓':index+1}</span><span>{t(`demo_${item}_label`)}</span></li>)}</ol>
   {chapter?<div className="demo-chapter"><div><span className="demo-step-count">{t('demoStepCount').replace('{step}',String(guide.step+1)).replace('{total}',String(chapters.length))}</span><h3>{t(`demo_${chapter}_title`)}</h3><p>{t(`demo_${chapter}_body`)}</p>{chapter==='month'&&<p className="demo-hint" role="status">{t(event?'demoEventWaiting':monthPassed?'demoMonthPassed':'demoMonthHint')}</p>}</div><div className="demo-actions">
    <button ref={reviewTrigger} className="demo-primary" disabled={busy||chapter==='investment'&&!province||chapter==='month'&&(Boolean(event)||monthPassed)} onClick={inspect}>{t(busy?'working':`demo_${chapter}_action`)}</button>
    {chapter==='people'&&province&&<button onClick={()=>{const state=useUIStore.getState();state.selectProvince(province.id);state.focusLocation(province.id);requestAnimationFrame(()=>{const panel=document.querySelector<HTMLElement>('[data-testid="population-panel"]');panel?.scrollIntoView({block:'start'});panel?.querySelector<HTMLElement>('summary')?.focus({preventScroll:true});});}}>{t('demoMeetPeople')}</button>}
    {chapter==='month'&&event&&<button onClick={()=>useUIStore.getState().setEventOpen(true)}>{t('demoReviewEvent')}</button>}
    <button disabled={busy||!canContinue} onClick={()=>{setNotice(null);update({step:guide.step+1,visited:false});}}>{t(chapter==='save'?'demoFinish':'demoNext')} <span aria-hidden="true">→</span></button>
   </div></div>:<div className="demo-completion"><p>{t('demoFinishedBody')}</p><div className="demo-actions"><button className="demo-primary" data-feedback-trigger onClick={()=>useUIStore.getState().setFeedbackOpen(true)}>{t('demoGiveFeedback')}</button><button onClick={()=>update({open:false})}>{t('demoContinueFree')}</button></div></div>}
   <footer><span>{t('demoNoBonuses')}</span><button disabled={busy} onClick={()=>update({open:false})}>{t('demoExploreFree')}</button></footer>
   {notice&&<p className="demo-notice" role="status">{t(notice)}</p>}
  </>}
  {review&&<DevelopmentDecision provinceId={review} kind="tax" onClose={()=>{setReview(null);mark();requestAnimationFrame(()=>reviewTrigger.current?.focus({preventScroll:true}));}}/>}
 </section>;
}
