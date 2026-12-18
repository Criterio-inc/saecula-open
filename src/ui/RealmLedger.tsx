import {useEffect,useMemo,useRef,useState} from 'react';
import {useUIStore} from './store';
import {translate} from './i18n';
import type {ReturnTypeOfCatalog} from './catalogTypes';
import {economyBreakdown} from '../sim/systems/economy';
import {balance,militaryBalance,diplomacyBalance} from '../data/scenario';

export function RealmLedger({catalog}:{catalog:ReturnTypeOfCatalog}){
 const world=useUIStore(s=>s.world),locale=useUIStore(s=>s.locale);
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[sort,setSort]=useState<'name'|'provinces'|'development'|'income'|'treasury'>('development');
 const dialog=useRef<HTMLDialogElement>(null);const t=(key:Parameters<typeof translate>[1])=>translate(locale,key);
 useEffect(()=>{if(open&&!dialog.current?.open)dialog.current?.showModal();else if(!open&&dialog.current?.open)dialog.current.close();},[open]);
 const rows=useMemo(()=>!open||!world?[]:catalog.countries.map(c=>{const finance=economyBreakdown(world,c.id,balance,militaryBalance,undefined,diplomacyBalance);return {id:c.id,name:c.name[locale],provinces:finance.provinceIds.length,development:finance.provinceIds.reduce((n,id)=>{const d=world.provinces[id]?.development;return n+(d?d.tax+d.production+d.manpower:0);},0),income:finance.net,treasury:world.countries[c.id]?.treasury??0};}).filter(c=>c.provinces>0&&c.name.toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale))).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name,locale):b[sort]-a[sort]||a.id.localeCompare(b.id)),[open,world,catalog,locale,query,sort]);
 const money=(n:number)=>new Intl.NumberFormat(locale,{minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100);
 return <><button onClick={()=>setOpen(true)} aria-haspopup="dialog">{t('realmLedger')}</button><dialog className="realm-ledger campaign-dialog" ref={dialog} aria-labelledby="realm-ledger-title" onCancel={()=>setOpen(false)} onClose={()=>setOpen(false)}><header><span className="eyebrow">{t('ledgerEyebrow')}</span><h2 id="realm-ledger-title">{t('realmLedger')}</h2><button onClick={()=>setOpen(false)} aria-label={t('closeDetails')}>×</button></header><div className="campaign-dialog-body"><p>{t('ledgerModelHint')}</p><label className="ledger-search">{t('searchRealmLedger')}<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="ledger-table-scroll"><table><thead><tr>{(['name','provinces','development','income','treasury'] as const).map(key=><th key={key} scope="col" aria-sort={sort===key?(key==='name'?'ascending':'descending'):'none'}><button onClick={()=>setSort(key)}>{t(key==='name'?'realmName':key==='provinces'?'landProvinces':key==='income'?'monthlyNet':key)} {sort===key?'↓':''}</button></th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.id} data-player={row.id===world?.playerId}><th scope="row"><button onClick={()=>{useUIStore.getState().selectCountry(row.id);setOpen(false);}}>{row.name}</button></th><td>{row.provinces}</td><td>{row.development}</td><td title={t('ledgerNetHint')}>{money(row.income)}</td><td title={t('ledgerTreasuryHint')}>{money(row.treasury)}</td></tr>)}</tbody></table></div></div></dialog></>;
}
