import {diplomacyColor} from '../render/mapModes';
import {goalProgress} from '../sim/systems/goals';
import {interiorScenario} from './InteriorPanels';
import {PlaceSearch} from './PlaceSearch';
import { useEffect, useRef,useMemo } from 'react';
import { translate } from './i18n';
import { useUIStore } from './store';
import type { AtlasController } from '../render/atlasMap';
import { mapModes } from '../render/mapModes';
import {mapDetailLevel} from '../render/labelLayout';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import type {AtlasMap} from '../data/mapSchema';
import type {World} from '../data/worldSchema';
function displayProvinces(map:AtlasMap,world:World|null){return map.provinces.map((province)=>{const state=world?.provinces[province.id];return state?{...province,religion:world?.interior.provinces[province.id]?.religion??null,culture:world?.interior.provinces[province.id]?.culture??null,diplomacyColor:diplomacyColor(world,world?.ownership[province.id]??null),development:state.development,tradeGood:state.tradeGood,population:state.population,autonomy:state.autonomy,unrest:state.unrest,controller:world?.military.controllers[province.id]??null,fortification:world?.military.forts[province.id]?.level??null}:province;});}

export function MapView({catalog}:{catalog:ReturnTypeOfCatalog}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const framedPlayer=useRef<string|null>(null);
  const rendererRef = useRef<AtlasController | null>(null);
  const map = useUIStore((state) => state.map);
  const reducedMotion=useUIStore(state=>state.preferences.reduceMotion);
  const locale = useUIStore((state) => state.locale);
  const status = useUIStore((state) => state.rendererStatus);
  const mode = useUIStore((state) => state.mode);
  const ownership = useUIStore((state) => state.ownership);
  const selected = useUIStore((state) => state.selectedProvince);
  const hovered = useUIStore((state) => state.hoveredProvince);
  const zoom = useUIStore((state) => state.zoom);
  const military=useUIStore((state)=>state.world?.military??null);
  const playerId=useUIStore((state)=>state.world?.playerId??null);
  const navigation=useUIStore((state)=>state.navigation);
  const focusRequest=useUIStore((state)=>state.focusRequest);
  const selectedFormation=useUIStore((state)=>state.selectedFormation);
  const tradeRoute=useUIStore(state=>state.tradeRoute);
  const economyRevision=useUIStore((state)=>state.viewRevision);
  const provinceData=useMemo(()=>map?displayProvinces(map,useUIStore.getState().world):undefined,[map,economyRevision]);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !map) return;
    let active = true;
    let controller: AtlasController | undefined;
    const state = useUIStore.getState();
    state.setRendererStatus('loading');
    void import('../render/parchmentMap').then(({ createParchmentMap }) => createParchmentMap(host, map, {
      select: state.selectProvince, hover: state.hoverProvince, camera: state.setZoom,selectFormation:(id)=>{const force=useUIStore.getState().world?.military.formations[id];state.selectFormation(id);if(force)state.selectCountry(useUIStore.getState().world?.interior.rebellions[force.owner]?.countryId??force.owner);},
    },catalog.countries)).then((result) => {
      if (!active) { result.dispose(); return; }
      controller = result;
      rendererRef.current = result;
      const latest = useUIStore.getState();
      result.setReducedMotion(latest.preferences.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches);
      result.update(latest.mode, latest.ownership, latest.selectedProvince, latest.locale,displayProvinces(map,latest.world));
      result.updateMilitary(latest.world?.military??null,latest.navigation,latest.selectedFormation,latest.world?.playerId??null);
      if(latest.focusRequest){const point=latest.navigation[latest.focusRequest.id]?.center??map.provinces.find((p)=>p.id===latest.focusRequest?.id)?.center;if(point)result.focus(point);}
      state.setRendererStatus('ready');
    }).catch(() => { if (active) state.setRendererStatus('failed'); });
    return () => { active = false; controller?.dispose(); rendererRef.current = null; };
  }, [map,catalog]);

  useEffect(() => { rendererRef.current?.update(mode, ownership, selected, locale,provinceData); }, [mode, ownership, selected, locale,provinceData]);
  useEffect(()=>{rendererRef.current?.setReducedMotion(reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches);},[reducedMotion]);
  useEffect(()=>{rendererRef.current?.updateMilitary(military,navigation,selectedFormation,playerId);},[military,navigation,selectedFormation,playerId,locale]);
  // Spelarens öppna riksmål som flaggor på kartan.
  const goalTargets=useMemo(()=>{const world=useUIStore.getState().world;if(!world?.playerId||world.military.exercise)return [];return goalProgress(world,interiorScenario(catalog),world.playerId).filter(item=>!item.done).flatMap(item=>item.provinces);},[economyRevision,playerId,catalog,ownership]);
  useEffect(()=>{rendererRef.current?.setGoals?.(goalTargets);},[goalTargets,status]);
  useEffect(()=>{rendererRef.current?.updateTradeRoute((tradeRoute??[]).map(id=>navigation[id]?.center??map?.provinces.find(p=>p.id===id)?.center).filter((p):p is [number,number]=>Boolean(p)));},[tradeRoute,navigation,map,status]);
  useEffect(()=>{if(!focusRequest)return;const currentNavigation=useUIStore.getState().navigation;const point=currentNavigation[focusRequest.id]?.center??map?.provinces.find((p)=>p.id===focusRequest.id)?.center;if(point)rendererRef.current?.focus(point);},[focusRequest,map]);
  useEffect(()=>{if(!playerId){framedPlayer.current=null;return;}if(status!=='ready'||!rendererRef.current||framedPlayer.current===playerId)return;
    framedPlayer.current=playerId;const state=useUIStore.getState();rendererRef.current.focusCountry(Object.keys(state.ownership).filter(id=>state.ownership[id]===playerId));
  },[playerId,status]);
  useEffect(()=>{
    const host=hostRef.current,stage=host?.parentElement,renderer=rendererRef.current;
    if(!host||!stage||!renderer)return;
    const overlays=[...stage.querySelectorAll<HTMLElement>('.map-tools,.map-mode-bar,.place-search,.atlas-legend,.map-hover,.map-context,.trade-route-close')];
    const sync=()=>{const origin=host.getBoundingClientRect();renderer.setExclusions(overlays.map(element=>{const r=element.getBoundingClientRect();return {x:r.left-origin.left-6,y:r.top-origin.top-6,width:r.width+12,height:r.height+12};}));};
    const observer=new ResizeObserver(sync);observer.observe(host);overlays.forEach(element=>observer.observe(element));stage.addEventListener('toggle',sync,true);sync();
    return ()=>{observer.disconnect();stage.removeEventListener('toggle',sync,true);};
  },[status,locale,mode,tradeRoute]);
  const hoveredProvince = map?.provinces.find((province) => province.id === hovered);
  const hoveredOwner=catalog.countries.find((country)=>country.id===(hoveredProvince?ownership[hoveredProvince.id]:null));

  return <section className="atlas-stage" aria-label={t('mapLabel')}>
    <div ref={hostRef} className="map-canvas" data-testid="map-host" />
    <PlaceSearch/>
    {status === 'loading' && <div className="atlas-loading" role="status">{t('loading')}</div>}
    <div className="map-tools" aria-label={t('mapTools')}>
      <button onClick={() => rendererRef.current?.zoom(1.4)} aria-label={t('zoomIn')}>+</button>
      <button onClick={() => rendererRef.current?.zoom(1 / 1.4)} aria-label={t('zoomOut')}>−</button>
      <button onClick={() => rendererRef.current?.reset()} aria-label={t('resetMap')}>⌖</button>
      <span title={t('zoomTip')}>{zoom}%</span>
    </div>
    <div className="map-mode-bar" role="group" aria-label={t('mapModes')}>
      {mapModes.map((item) => <button key={item} title={item==='military'?t('forceMapReadability'):undefined} aria-pressed={item === mode} onClick={() => useUIStore.getState().setMode(item)}>{t(item)}</button>)}
    </div>
    <div className="map-context" aria-live="polite"><span>{t(`mapDetail_${mapDetailLevel(zoom/100)}`)}</span><small>{t('mapDetailHint')}</small></div>{tradeRoute&&<button className="trade-route-close" onClick={()=>useUIStore.getState().setTradeRoute(null)}>{t('marketHideRoute')}</button>}
    <div className="atlas-compass" aria-hidden="true"><span>{t('north')}</span><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="29"/><circle cx="40" cy="40" r="34"/><path d="M40 4 48 32 76 40 48 48 40 76 32 48 4 40 32 32Z"/><path d="M40 4 40 40 48 32Z M4 40 40 40 32 48Z M40 76 40 40 32 48Z M76 40 40 40 48 32Z" className="filled"/></svg></div>
    <div className="map-hover" aria-live="polite">{hoveredProvince ? `${hoveredProvince.name[locale]}${hoveredOwner ? ` · ${hoveredOwner.name[locale]} · ${t('estimated')}`:''}` : t('mapHint')}</div>
    <details className="atlas-legend"><summary><span className="legend-title">{t(mode)}</span> · {t('mapKey')}</summary><div><span className="legend-key"><i className="unknown-key" />{t('unreviewed')}</span>{mode === 'terrain' && <><span className="legend-key"><i className="mountain-key" />{t('mountains')}</span><span className="legend-key"><i className="sea-key" />{t('sea')}</span></>}<span>{t(mode==='political'?'mapEstimatedNote':mode==='terrain'?'environmentEstimatedNote':mode==='economy'?'economyMapNote':mode==='trade'?'tradeMapNote':mode==='military'?'militaryMapNote':mode==='diplomacy'?'diplomacyMapNote':'identityMapNote')}</span></div></details>
    {status === 'failed' && <div className="map-error" role="alert">{t('errorRenderer')}</div>}
  </section>;
}
