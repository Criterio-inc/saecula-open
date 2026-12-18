import {RealmArms} from './RealmArms';
import type {ReturnTypeOfCatalog} from './catalogTypes';
import {demoRealms} from './DemoJourney';
import {useUIStore} from './store';
import {translate,type TextKey} from './i18n';

export function DemoSetup({catalog,selected,onSelect,onStart,busy}:{catalog:ReturnTypeOfCatalog;selected:string;onSelect:(id:string)=>void;onStart:()=>void;busy:boolean}){
 const locale=useUIStore(s=>s.locale),t=(key:TextKey)=>translate(locale,key);
 return <section className="demo-setup" aria-labelledby="demo-setup-title">
  <p className="demo-duration">{t('demoDuration')}</p><h3 id="demo-setup-title">{t('demoSetupTitle')}</h3><p>{t('demoSetupBody')}</p>
  <div className="demo-realm-grid" role="group" aria-label={t('demoRecommendedRealms')}>{demoRealms.map(id=>{const realm=catalog.countries.find(c=>c.id===id);if(!realm)return null;return <button key={id} className="demo-realm" aria-pressed={selected===id} onClick={()=>onSelect(id)}><span className="demo-realm-top"><RealmArms country={realm}/><small>{t(`demo_${id}_tag`)}</small></span><strong>{realm.name[locale]}</strong><span>{t(`demo_${id}_description`)}</span><em>{t(`demo_${id}_goal`)}</em><span className="demo-realm-choice">{t(selected===id?'demoRealmSelected':'demoChooseRealm')} <span aria-hidden="true">{selected===id?'✓':'→'}</span></span></button>;})}</div>
  <div className="demo-start-row"><button className="primary-action" disabled={busy} onClick={onStart}>{t(busy?'working':'demoBegin')} <span aria-hidden="true">↗</span></button><span>{t('demoStartHint')}</span></div>
  <details className="demo-expectations"><summary>{t('demoExpectationsTitle')}</summary><p>{t('demoExpectationsBody')}</p><p>{t('demoSaveHint')}</p><p>{t('demoSeedHint')}</p></details>
 </section>;
}
