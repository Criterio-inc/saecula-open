import {useState} from 'react';
import {useUIStore} from './store';
import {translate} from './i18n';
export function PlaceSearch(){
 const map=useUIStore(s=>s.map),locale=useUIStore(s=>s.locale),player=useUIStore(s=>s.world?.playerId),ownership=useUIStore(s=>s.ownership);
 const [query,setQuery]=useState(''),[owned,setOwned]=useState(false);
 const t=(key:Parameters<typeof translate>[1])=>translate(locale,key);
 const places=map?.provinces.filter(p=>(!owned||ownership[p.id]===player)&&p.name[locale].toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale))).sort((a,b)=>a.name[locale].localeCompare(b.name[locale],locale))??[];
 return <details className="place-search"><summary>{t('findPlace')}</summary><div><label>{t('searchProvince')}<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>{player&&<label className="owned-search"><input type="checkbox" checked={owned} onChange={e=>setOwned(e.target.checked)}/>{t('onlyOwnedPlaces')}</label>}<label><span className="sr-only">{t('provinceResults')}</span><select size={6} value="" onChange={e=>{if(!e.target.value)return;const state=useUIStore.getState();state.selectProvince(e.target.value);state.focusLocation(e.target.value);}}>{places.map(p=><option key={p.id} value={p.id}>{p.name[locale]}</option>)}</select></label>{!places.length&&<p>{t('noPlaces')}</p>}</div></details>;
}
