import {useEffect,useRef} from 'react';
import {useUIStore} from './store';
import {translate,type TextKey} from './i18n';
import {balance,militaryBalance,diplomacyBalance} from '../data/scenario';
import {developmentPreview} from '../sim/systems/economy';
import {useActionFeedback} from './useActionFeedback';

export type DevelopmentKind='tax'|'production'|'manpower';
export function DevelopmentDecision({provinceId,kind,onKind,onClose}:{provinceId:string;kind:DevelopmentKind;onKind?:(kind:DevelopmentKind)=>void;onClose:()=>void}){
 const world=useUIStore(s=>s.world),map=useUIStore(s=>s.map),locale=useUIStore(s=>s.locale),dialog=useRef<HTMLDialogElement>(null),{run,pending,feedback}=useActionFeedback();
 const t=(key:TextKey)=>translate(locale,key),money=(n:number)=>(n/100).toLocaleString(locale,{minimumFractionDigits:2,maximumFractionDigits:2});
 useEffect(()=>{dialog.current?.showModal();},[]);
 const province=world?.provinces[provinceId],player=world?.playerId?world.countries[world.playerId]:null;
 if(!world||!province?.development||!player)return null;
 const quote=developmentPreview(world,world.playerId,provinceId,kind,balance,militaryBalance,diplomacyBalance);
 return <dialog ref={dialog} className="development-decision" aria-labelledby="development-decision-title" onCancel={event=>{if(pending)event.preventDefault();}} onClose={onClose}>
  <header><span className="eyebrow">{t('decisionReview')}</span><button aria-label={t('closeDetails')} disabled={pending} onClick={()=>dialog.current?.close()}>×</button><h2 id="development-decision-title">{t('developProvinceTitle')}</h2><p>{map?.provinces.find(p=>p.id===provinceId)?.name[locale]}</p></header>
  <div className="decision-paper">{onKind&&<div className="decision-kinds" role="group" aria-label={t('development')}>{(['tax','production','manpower'] as const).map(item=><button key={item} disabled={pending} aria-pressed={kind===item} onClick={()=>onKind(item)}>{t(item)}</button>)}</div>}<h3>{t(kind)} <span>{province.development[kind]} → {province.development[kind]+1}</span></h3><p>{t(`developmentEffect_${kind}`)}</p>{kind==='production'&&world.market&&!world.military.exercise&&<p>{t('marketDevelopmentHint')}</p>}
   <dl><div><dt>{t('decisionCostNow')}</dt><dd>{money(quote.cost)} {t('coins')}<small>{balance.developmentPowerCost} {t(quote.power)}</small></dd></div><div><dt>{t('decisionTreasuryAfter')}</dt><dd>{money(player.treasury-quote.cost)} {t('coins')}</dd></div><div><dt>{t('decisionMonthlyChange')}</dt><dd>{quote.monthlyNetChange>=0?'+':''}{money(quote.monthlyNetChange)}<small>{t('monthly')}</small></dd></div>{quote.manpowerCapacityChange!==0&&<div><dt>{t('decisionManpowerChange')}</dt><dd>+{quote.manpowerCapacityChange.toLocaleString(locale)}</dd></div>}</dl>
   <div className="decision-explanation"><p>{t('decisionCostExplanation')}</p><p>{t('decisionIncomeExplanation')}</p></div><p className="decision-assumption">{t('decisionCurrentConditions')}</p>{quote.error&&<p role="alert">{t(`error_${quote.error}` as TextKey)}</p>}{feedback}
   <div className="decision-actions"><button disabled={pending} onClick={()=>dialog.current?.close()}>{t('decisionCancel')}</button><button className="primary-action" disabled={pending||Boolean(quote.error)} onClick={()=>void run({type:'developProvince',provinceId,kind}).then(result=>{if(result)dialog.current?.close();})}>{t(pending?'working':'confirmDevelopment')}</button></div>
  </div>
 </dialog>;
}
