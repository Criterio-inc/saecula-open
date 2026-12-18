import {PopulationPanel} from './PopulationPanel';
import {FeedbackDialog} from './FeedbackDialog';
import {openDemoJourney} from './DemoJourney';
import {CampaignMenu} from './CampaignMenu';
import {AudioController} from './AudioController';
import {RealmLedger} from './RealmLedger';
import {ProvinceBuildings} from './ProvinceBuildings';
import {attachCampaignEnvironment,newCampaign,observeAutosave} from './campaign';
import {sendGame} from './gameBridge';
import {EventWindow} from './EventPanels';
import {PlayerGuide} from './PlayerGuide';
import {ProvinceInterior} from './InteriorPanels';
import {WorldChronicle} from './WorldChronicle';
import {SituationOverview} from './SituationOverview';
import {MapNotices} from './MapNotices';
import { useEffect, useRef, useState } from 'react';
import type { GameConfig } from '../data/schema';
import atlasUrl from '../../data/map.json?url';
import { mapSchema } from '../data/mapSchema';
import { createSimulationClient, type SimulationClient } from '../worker/client';
import { translate, type TextKey } from './i18n';
import { MapView } from './MapView';
import { useUIStore } from './store';
import { CountryPanel } from './CountryPanel';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import { uniqueSourceLinks } from './sourceLinks';
import {attachGameClient} from './gameBridge';
import {GameHud,CountryGovernment,ProvinceDevelopment} from './GamePanels';

export function App({ config, catalog: countryCatalog }: { config: GameConfig; catalog: ReturnTypeOfCatalog }) {
  // Kartbordet: lådorna till vänster (riket, provinsen) och höger (översikt, introduktion) kan fällas in.
  const [leftOpen,setLeftOpen]=useState(true),[rightOpen,setRightOpen]=useState(true);
  const screen=useUIStore(state=>state.screen);
  const campaignLabel=useUIStore(state=>state.campaignLabel);
  const locale = useUIStore((state) => state.locale);
  const map = useUIStore((state) => state.map);
  const selected = useUIStore((state) => state.selectedProvince);
  const selectedCountry = useUIStore((state) => state.selectedCountry);
  const ownership = useUIStore((state) => state.ownership);
  const world=useUIStore((state)=>state.world);
  const rendererStatus = useUIStore((state) => state.rendererStatus);
  const workerStatus = useUIStore((state) => state.workerStatus);
  const checking = useUIStore((state) => state.checking);
  const verified = useUIStore((state) => state.verified);
  const clientRef = useRef<SimulationClient | null>(null);
  const t = (key: TextKey) => translate(locale, key);
  const date = new Intl.DateTimeFormat(locale === 'sv' ? 'sv-SE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${world?.date??config.startDate}T00:00:00Z`));
  const province = map?.provinces.find((item) => item.id === selected);
  const region=map?.regions.find((item)=>item.id===province?.regionId);
  const owner=countryCatalog.countries.find((country)=>country.id===(province?ownership[province.id]:null));
  const regionSources=uniqueSourceLinks(region?.source??[],countryCatalog.sources);
  const landCount = map?.provinces.filter((item) => item.kind === 'land').length ?? 0;
  const seaCount = map?.provinces.filter((item) => item.kind === 'sea').length ?? 0;
  const unresolved = map?.provinces.filter((item) => item.kind === 'land' && !ownership[item.id]).length ?? 0;

  useEffect(() => { document.documentElement.lang = locale; document.title = config.name; }, [locale, config.name]);
  useEffect(() => {
    let active = true;
    let client: SimulationClient | undefined;
    const abort = new AbortController();
    const state = useUIStore.getState();
    state.setWorkerStatus('loading');
    void (async () => {
      const response = await fetch(atlasUrl, { signal: abort.signal });
      if (!response.ok) throw new Error('MAP_LOAD_FAILED');
      const atlas = mapSchema.parse(await response.json());
      if (!active) return;
      state.setMap(atlas);
      client = createSimulationClient();
      clientRef.current = client;
      attachGameClient(client);client.subscribe((snapshot)=>{if(active){state.setSnapshot(snapshot);observeAutosave(snapshot);}});
      client.subscribeFailure(()=>{if(active)state.setWorkerStatus('failed');});
      attachCampaignEnvironment({client,map:atlas,catalog:countryCatalog,config});
      await newCampaign();
      if (active) { state.setScreen('home');state.setWorkerStatus('ready'); }
    })().catch(() => { if (active) state.setWorkerStatus('failed'); });
    return () => { active = false; abort.abort(); client?.dispose(); clientRef.current = null;attachGameClient(null);attachCampaignEnvironment(null); };
  }, [config, countryCatalog]);

  async function checkFoundation() {
    const state = useUIStore.getState(); state.setChecking(true); state.setVerified(false);
    try {
      const snapshot = await clientRef.current?.inspect();
      if (!snapshot) throw new Error('WORKER_MISSING');
      state.setSnapshot(snapshot); state.setWorkerStatus('ready'); state.setVerified(true);
    } catch { state.setWorkerStatus('failed'); }
    finally { state.setChecking(false); }
  }

  return <><AudioController/><CampaignMenu config={config} catalog={countryCatalog}/><PlayerGuide trigger={false}/><FeedbackDialog name={config.name} catalog={countryCatalog}/><div className="atlas-app" hidden={screen!=='atlas'}>
    <header className="atlas-topbar">
      <div className="atlas-brand"><svg viewBox="0 0 90 90" aria-hidden="true"><circle cx="45" cy="45" r="34"/><circle cx="45" cy="45" r="25"/><path d="M45 0V90M0 45H90M15 15 75 75M75 15 15 75"/><path d="M29 42 23 27 37 33 45 20 53 33 67 27 61 42Z" className="crown"/></svg><div><span className="brand-name">{config.name}</span><span className="brand-tagline">{t('tagline')}</span></div></div>
      <div className="atlas-top-metrics"><span className="atlas-count" title={t('countTip')}>{landCount || '—'}<small>{t('landProvinces')}</small></span><span className="atlas-count" title={t('countTip')}>{seaCount || '—'}<small>{t('seaZones')}</small></span><span className="atlas-date" data-date={world?.date??config.startDate} title={t('dateTip')}>{date}<small>{t(world?.paused?'pausedDate':'runningDate')}</small></span></div>
      <div className="topbar-actions"><button onClick={()=>{void sendGame({type:'timeControl',paused:true});useUIStore.getState().setScreen('home');}}>{t('mainMenu')}</button><RealmLedger catalog={countryCatalog}/><button onClick={()=>useUIStore.getState().setGuideOpen(true)}>{t('playerGuide')}</button><button data-feedback-trigger aria-haspopup="dialog" onClick={()=>useUIStore.getState().setFeedbackOpen(true)}>{t('feedbackTitle')}</button><label className="language"><span className="sr-only">{t('language')}</span><select value={locale} onChange={(event) => useUIStore.getState().setLocale(event.target.value === 'en' ? 'en' : 'sv')}><option value="sv">{t('sv')}</option><option value="en">{t('en')}</option></select></label></div>
    </header>
    <GameHud catalog={countryCatalog} gameName={config.name}/>
    {world?.playerId&&!world.military.exercise&&<div className="demo-help-bar"><span>{t('demoHelpHint')}</span><button onClick={()=>void openDemoJourney()}>{t('demoReopen')} <span aria-hidden="true">↗</span></button></div>}
    <main className={`atlas-main${leftOpen?' left-open':' left-closed'}${rightOpen?' right-open':' right-closed'}`}>
      <MapView catalog={countryCatalog}/>
      <MapNotices catalog={countryCatalog}/>
      <button className="drawer-toggle drawer-left" aria-expanded={leftOpen} onClick={()=>setLeftOpen(!leftOpen)}>{t(leftOpen?'drawerHideRealm':'drawerShowRealm')}</button>
      <button className="drawer-toggle drawer-right" aria-expanded={rightOpen} onClick={()=>setRightOpen(!rightOpen)}>{t(rightOpen?'drawerHideOverview':'drawerShowOverview')}</button>
      <aside className="atlas-sidebar">
        <span className="eyebrow atlas-phase" hidden={Boolean(world?.playerId)}>{t('atlasDesk')}</span>
        <div className="atlas-welcome" hidden={Boolean(selectedCountry||province)}><h1>{t('atlasHeading')}</h1><p className="atlas-intro">{t('atlasIntro')}</p><div className="atlas-rule"/></div>
        <nav className={`inspector-links${province?' has-place':''}`} aria-label={t('inspectorNavigation')}><button onClick={()=>document.querySelector('.atlas-stage')?.scrollIntoView({block:'center'})}>{t('backToMap')} ↑</button>{province&&<button onClick={()=>document.querySelector('[data-testid="province-development"]')?.scrollIntoView({block:'start'})}>{t('inspectorProvince')} ↓</button>}<button onClick={()=>document.querySelector('.government-panel')?.scrollIntoView({block:'start'})}>{t('inspectorRealm')} ↓</button></nav><CountryPanel catalog={countryCatalog}/>

        {province ? <section className="province-panel" data-testid="province-panel"><span className="eyebrow">{t(province.kind === 'land' ? 'landProvince' : 'seaZone')}</span><h2>{province.name[locale]}</h2><dl>
          <dt>{t('owner')}</dt><dd>{owner?.name[locale] ?? t(province.kind==='sea'?'notApplicable':'unresolved')}</dd>
          <dt>{t('territorialEvidence')}</dt><dd>{t(province.ownershipStatus==='estimated'?'estimated':province.kind==='sea'?'notApplicable':'unresolved')}</dd>
          <dt>{t('militaryControl')}</dt><dd>{countryCatalog.countries.find((c)=>c.id===world?.military.controllers[province.id])?.name[locale]??(world?.interior.rebellions[world?.military.controllers[province.id]??'']?t('rebels'):t('unresolved'))}</dd><dt>{t('fortLevel')}</dt><dd title={t('militaryModelNote')}>{world?.military.forts[province.id]?.level??t('notApplicable')}</dd>
          <dt>{t('terrain')}</dt><dd>{t(province.terrain)}</dd>
          <dt>{t('climate')}</dt><dd>{t(province.climate)}</dd>
          <dt>{t('neighbors')}</dt><dd title={t('neighborsTip')}>{province.neighbors.length}</dd>
          <dt>{t('coast')}</dt><dd>{t(province.coast ? 'yes' : 'no')}</dd>
          <dt>{t('port')}</dt><dd title={t('portModelTip')}>{province.port ? t('estimatedPort') : t('portNotAssigned')}</dd>
          <dt>{t('confidence')}</dt><dd>{t(province.confidence === 'hög' ? 'high' : province.confidence === 'medel' ? 'medium' : 'low')}</dd>
        </dl><p className="source-note">{t('source')}: {region ? `${region.name[locale]} · ${t('estimatedSource')}` : t(province.kind==='sea'?'generatedSeaSource':'ownerSourceMissing')}</p>{region && <details className="source-details"><summary title={t('sourceCountTip')}>{t('viewSources')} ({regionSources.length})</summary><div className="country-source-links">{regionSources.map((source)=><a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.publisher} ↗</a>)}</div></details>}<p className="source-note" title={`${province.terrainSource}; ${province.climateSource}`}>{t('environmentModelNote')}</p><span className="coordinates" title={t('coordinatesTip')}>{Math.abs(province.location[1]).toFixed(2)}° {t(province.location[1]>=0?'north':'south')} · {Math.abs(province.location[0]).toFixed(2)}° {t(province.location[0]>=0?'east':'west')}</span><button className="text-button" onClick={() => useUIStore.getState().selectProvince(null)}>{t('closeProvince')}</button></section> : <section className="atlas-guide" hidden={Boolean(world?.playerId)}><div className="guide-symbol" aria-hidden="true">✧</div><h2>{t('exploreHeading')}</h2><p>{t('exploreText')}</p><span className="guide-note">{t('mapHint')}</span></section>}
        {province && <><PopulationPanel provinceId={province.id}/><ProvinceDevelopment provinceId={province.id}/><ProvinceBuildings provinceId={province.id}/><ProvinceInterior catalog={countryCatalog} provinceId={province.id}/></>}<CountryGovernment catalog={countryCatalog}/><WorldChronicle catalog={countryCatalog}/><section className="source-status"><span className="eyebrow">{t('sourceStatus')}</span><h2>{t('sourcesUnderReview')}</h2><p>{t('pendingOwners').replace('{count}', String(unresolved))}</p><span className="source-badge">{t('physicalSource')}</span></section>
        <section className="atlas-health"><div className="status-row" data-testid="renderer-status" data-status={rendererStatus} title={t('rendererTip')}><span>{t('renderer')}</span><span className={`status ${rendererStatus}`}><i/>{t(rendererStatus)}</span></div><div className="status-row" data-testid="worker-status" data-status={workerStatus} title={t('workerTip')}><span>{t('worker')}</span><span className={`status ${workerStatus}`}><i/>{t(workerStatus)}</span></div><button className="check-button" onClick={() => void checkFoundation()} disabled={workerStatus !== 'ready' || checking}>{t(checking ? 'checking' : 'check')}<span aria-hidden="true">↗</span></button><p className="verification" aria-live="polite">{verified ? t('verifiedAtlas') : workerStatus === 'failed' ? t('errorWorker') : '\u00a0'}</p></section>
      </aside>
      <div className="atlas-workspace"><SituationOverview catalog={countryCatalog}/><div className="atlas-sheet-heading"><span>{t('scope')}</span><span>{t('edition1b')}</span></div>{province&&<div className="map-selection"><span><small>{t(province.kind==='land'?'landProvince':'seaZone')}</small><strong>{province.name[locale]}</strong></span><button onClick={()=>document.querySelector('[data-testid="province-panel"]')?.scrollIntoView({block:'start'})}>{t('inspectProvince')} <span aria-hidden="true">↗</span></button><button aria-label={t('closeProvince')} onClick={()=>useUIStore.getState().selectProvince(null)}>×</button></div>}<div className="atlas-footnote"><span>{campaignLabel?`${t('customRules')}: ${campaignLabel}`:t('local')}</span><span>{t('projectionName')}</span></div></div>
    </main>
    <EventWindow catalog={countryCatalog}/>
  </div></>;
}
