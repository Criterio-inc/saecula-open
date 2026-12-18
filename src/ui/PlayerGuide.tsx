import {useEffect,useRef,useState} from 'react';
import {useUIStore} from './store';
import {translate,type TextKey} from './i18n';

const steps=['realm','economy','development','time','world'] as const;
type GuideStep=typeof steps[number];

/** Navigation only: each action opens existing information without issuing game orders. */
export function PlayerGuide({trigger=true}:{trigger?:boolean}){
  const locale=useUIStore(state=>state.locale);
  const open=useUIStore(state=>state.guideOpen),setOpen=useUIStore(state=>state.setGuideOpen);
  const [step,setStep]=useState<GuideStep>('realm');
  const dialog=useRef<HTMLDialogElement>(null);
  const t=(key:TextKey)=>translate(locale,key);
  useEffect(()=>{if(open&&!dialog.current?.open)dialog.current?.showModal();else if(!open&&dialog.current?.open)dialog.current.close();},[open]);
  function explore(){
    setOpen(false);
    useUIStore.getState().setScreen('atlas');
    const state=useUIStore.getState();
    const playerId=state.world?.playerId;
    if(step==='realm'||!playerId){
      const picker=document.getElementById('country-picker');
      picker?.scrollIntoView({block:'center'});picker?.focus({preventScroll:true});return;
    }
    state.selectCountry(playerId);
    if(step==='development'){
      const province=state.map?.provinces.find(item=>item.kind==='land'&&state.ownership[item.id]===playerId);
      if(province){state.selectProvince(province.id);state.focusLocation(province.id);}
    }else if(step==='economy')state.setCountryTab('economy');
    else if(step==='world')state.setCountryTab('diplomacy');
    requestAnimationFrame(()=>{
      const target=document.querySelector(step==='time'?'.time-controls':step==='development'?'.province-development':'.government-panel');
      target?.scrollIntoView({block:'nearest'});
      target?.querySelector<HTMLElement>('button,select')?.focus({preventScroll:true});
    });
  }
  return <>
    {trigger&&<button className="guide-open" aria-haspopup="dialog" onClick={()=>setOpen(true)}>{t('playerGuide')}</button>}
    <dialog ref={dialog} className="player-guide" aria-labelledby="player-guide-title" onCancel={()=>setOpen(false)} onClose={()=>setOpen(false)}>
      <header><span className="eyebrow">{t('guideEyebrow')}</span><button className="guide-close" aria-label={t('closeDetails')} onClick={()=>setOpen(false)}>×</button><h2 id="player-guide-title">{t('guideTitle')}</h2><p>{t('guideIntro')}</p></header>
      <div className="guide-layout"><nav aria-label={t('guideChapters')}>{steps.map((item,index)=><button key={item} aria-current={step===item?'step':undefined} onClick={()=>setStep(item)}><span>{index+1}</span>{t(`guide_${item}_title`)}</button>)}</nav>
        <article><span className="guide-ornament" aria-hidden="true">✧</span><h3>{t(`guide_${step}_title`)}</h3><p>{t(`guide_${step}_body`)}</p><aside>{t(`guide_${step}_tip`)}</aside><button className="guide-explore" onClick={explore}>{t(`guide_${step}_action`)} <span aria-hidden="true">↗</span></button></article></div>
      <footer><span>{t('guideNoOrders')}</span><button onClick={()=>setOpen(false)}>{t('guideReturn')}</button></footer>
    </dialog>
  </>;
}
