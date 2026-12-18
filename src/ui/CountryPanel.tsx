import type { ReturnTypeOfCatalog } from './catalogTypes';
import {RealmArms,armsOf} from './RealmArms';
import {useState} from 'react';
import { useUIStore } from './store';
import { translate, type TextKey } from './i18n';
import { uniqueSourceLinks } from './sourceLinks';

export function CountryPanel({catalog}:{catalog:ReturnTypeOfCatalog}) {
  const locale=useUIStore((state)=>state.locale);
  const player=useUIStore((state)=>state.world?.playerId);
  const selected=useUIStore((state)=>state.selectedCountry);
  const map=useUIStore((state)=>state.map);
  const ownership=useUIStore((state)=>state.ownership);
  const t=(key:TextKey)=>translate(locale,key);
  const [query,setQuery]=useState('');
  const normalise=(value:string)=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase(locale);
  const choices=catalog.countries.filter((item)=>item.id===selected||normalise(item.name[locale]).includes(normalise(query)));
  const country=catalog.countries.find((item)=>item.id===selected);
  const union=catalog.unions.find((item)=>item.id===country?.union);
  const count=country ? map?.provinces.filter((province)=>ownership[province.id]===country.id).length ?? 0 : 0;
  const sources=uniqueSourceLinks(country?.source??[],catalog.sources);
  const capital=map?.capitals.find((item)=>item.countryId===country?.id);
  return <section className="country-catalog">
    <label className="eyebrow" htmlFor="country-picker">{t('realmCatalog')}</label>
    <input type="search" className="realm-search" aria-label={t('realmSearch')} placeholder={t('realmSearchHint').replace('{count}',String(catalog.countries.length))} value={query} onChange={(event)=>setQuery(event.target.value)}/>
    <select id="country-picker" value={selected ?? ''} onChange={(event)=>{useUIStore.getState().selectCountry(event.target.value || null);setQuery('');}}>
      <option value="">{t('chooseRealm')}</option>
      {choices.map((item)=><option key={item.id} value={item.id}>{item.name[locale]}</option>)}
    </select>
    {country && <div className="country-record" data-testid="country-record">
      <div className="country-title"><RealmArms country={country} large title={t(armsOf(country.id)?'armsTip':'flagTip')}/><h2>{country.name[locale]}</h2>{country.id===player&&<small className="realm-owned">{t('playerCountry')}</small>}</div>
      <details className="country-background source-details"><summary>{t('historicalEvidence')}</summary><dl><dt>{t('identityConfidence')}</dt><dd>{t(country.confidence==='hög'?'high':country.confidence==='medel'?'medium':'low')}</dd><dt>{t('territorialEvidence')}</dt><dd>{t(count ? 'estimated' : 'unresolved')}</dd><dt>{t('mappedProvinces')}</dt><dd title={t('mappedProvincesTip')}>{count}</dd>{union && <><dt>{t('union')}</dt><dd>{union.name[locale]}</dd></>}</dl>
      <p>{t(count ? 'countryEstimatedTerritory' : 'countryIdentityOnly')}</p>
      {capital && <p className="court-center">{t('courtCenter')}: {capital.name[locale]}</p>}
      <details className="source-details"><summary title={t('sourceCountTip')}>{t('viewSources')} ({sources.length})</summary><div className="country-source-links">{sources.map((source)=><a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.publisher} ↗</a>)}</div></details>
      </details>
    </div>}
  </section>;
}
