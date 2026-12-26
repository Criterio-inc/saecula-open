import {useUIStore} from './store';
import {translate,type TextKey} from './i18n';
import {balance} from '../data/scenario';
import {buildingQuote} from '../sim/systems/civic';
import {useActionFeedback} from './useActionFeedback';
export function ProvinceBuildings({provinceId}:{provinceId:string}){
 const world=useUIStore(s=>s.world),locale=useUIStore(s=>s.locale),{run,pending,feedback}=useActionFeedback();const t=(key:TextKey)=>translate(locale,key);
 const p=world?.provinces[provinceId];if(!world||!p?.development)return null;
 const money=(n:number)=>(n/100).toLocaleString(locale,{minimumFractionDigits:2,maximumFractionDigits:2});
 return <section className="province-buildings" data-testid="province-buildings"><span className="eyebrow">{t('buildings')}</span><h2>{t('buildingHeading')}</h2>{p.construction&&<div className="construction-status"><strong>{t(`building_${p.construction.kind}`)}</strong><progress aria-label={t('constructionProgress')} max={balance.civic.buildings.find(b=>b.id===p.construction!.kind)!.days} value={balance.civic.buildings.find(b=>b.id===p.construction!.kind)!.days-p.construction.remainingDays}/><span>{p.construction.remainingDays} {t('daysRemaining')}</span><small>{t('constructionOccupation')}</small></div>}
 {balance.civic.buildings.map(b=>{const q=buildingQuote(world,world.playerId,provinceId,b.id,balance),built=p.buildings.includes(b.id);return <article key={b.id} data-building={b.id} className={built?'built':''}><div className="building-symbol" aria-hidden="true">{b.id==='counting-house'?'▥':b.id==='workshop'?'⚒':'⌁'}</div><div><h3>{t(`building_${b.id}`)}</h3><p>{t(`building_${b.id}_description`)}</p><dl>{Object.entries(b.effects).filter(([,amount])=>amount>0).map(([key,value])=><div key={key}><dt>{t(key==='movement'?'buildingTravelTime':`modifier_${key}` as TextKey)}</dt><dd>{key==='movement'?'−':'+'}{Math.round(value*100)}%</dd></div>)}</dl><small>{t(b.track)} {b.level} · {b.days} {t('days')} · {money(q.cost)} {t('coins')}</small><button disabled={pending||Boolean(q.error)} title={q.error?t(`error_${q.error}` as TextKey):`${money(q.cost)} ${t('coins')}`} onClick={()=>void run({type:'buildProvince',provinceId,kind:b.id})}>{t(built?'buildingComplete':'startBuilding')}</button>{q.error&&!built&&<span className="building-requirement">{t(`error_${q.error}` as TextKey)}</span>}</div></article>;})}{feedback}</section>;
}
