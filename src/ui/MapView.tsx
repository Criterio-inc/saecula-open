import {diplomacyColor} from '../render/mapModes';
import {goalProgress} from '../sim/systems/goals';
import {interiorScenario} from './InteriorPanels';
import {PlaceSearch} from './PlaceSearch';
import { useEffect, useRef,useMemo } from 'react';
import { translate } from './i18n';
import { useUIStore } from './store';
import type { AtlasController } from '../render/atlasMap';
import { mapModes,mapLegend } from '../render/mapModes';
import {balance} from '../data/scenario';
import {idle,marchPlan,orderMarch} from './marching';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import type {AtlasMap} from '../data/mapSchema';
import type {World} from '../data/worldSchema';
function displayProvinces(map:AtlasMap,world:World|null){return map.provinces.map((province)=>{const state=world?.provinces[province.id];return state?{...province,religion:world?.interior.provinces[province.id]?.religion??null,culture:world?.interior.provinces[province.id]?.culture??null,diplomacyColor:diplomacyColor(world,world?.ownership[province.id]??null),development:state.development,tradeGood:state.tradeGood,population:state.population,autonomy:state.autonomy,unrest:state.unrest,controller:world?.military.controllers[province.id]??null,fortification:world?.military.forts[province.id]?.level??null}:province;});}

/** Hur mycket av kartan som ett öppet rum täcker från vänster, så att platsen man söker hamnar i den fria delen. */
function coveredLeft(host:HTMLElement|null){const room=document.querySelector('.room-panel');if(!host||!room)return 0;const r=room.getBoundingClientRect(),h=host.getBoundingClientRect();return r.width<h.width*.6?Math.max(0,r.right-h.left):0;}

export function MapView({catalog}:{catalog:ReturnTypeOfCatalog}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const framedPlayer=useRef<string|null>(null);
  const rendererRef = useRef<AtlasController | null>(null);
  const modesRef=useRef<HTMLDetailsElement>(null);
  const map = useUIStore((state) => state.map);
  const reducedMotion=useUIStore(state=>state.preferences.reduceMotion);
  const graphics=useUIStore(state=>state.preferences.graphics);
  const locale = useUIStore((state) => state.locale);
  const status = useUIStore((state) => state.rendererStatus), worker = useUIStore((state) => state.workerStatus);
  const mode = useUIStore((state) => state.mode);
  const ownership = useUIStore((state) => state.ownership);
  const selected = useUIStore((state) => state.selectedProvince);
  const hovered = useUIStore((state) => state.hoveredProvince);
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
      select:(id)=>{const s=useUIStore.getState();if(s.marching&&id){void orderMarch(id);return;}if(s.selectedFormation)s.selectFormation(null);s.selectProvince(id);},command:(id)=>{if(id&&useUIStore.getState().selectedFormation)void orderMarch(id);}, hover: state.hoverProvince, camera: state.setZoom,selectFormation:(id)=>{const force=useUIStore.getState().world?.military.formations[id];const now=useUIStore.getState().world;state.selectFormation(id);if(force&&now&&force.owner===now.playerId&&idle(now,force))state.setMarching(true);if(force)state.selectCountry(useUIStore.getState().world?.interior.rebellions[force.owner]?.countryId??force.owner);},
    },catalog.countries)).then((result) => {
      if (!active) { result.dispose(); return; }
      controller = result;
      rendererRef.current = result;
      const latest = useUIStore.getState();
      result.setReducedMotion(latest.preferences.reduceMotion||matchMedia('(prefers-reduced-motion: reduce)').matches);
      result.setQuality?.(latest.preferences.graphics);
      result.update(latest.mode, latest.ownership, latest.selectedProvince, latest.locale,displayProvinces(map,latest.world));
      result.updateMilitary(latest.world?.military??null,latest.navigation,latest.selectedFormation,latest.world?.playerId??null);
      if(latest.focusRequest){const point=latest.navigation[latest.focusRequest.id]?.center??map.provinces.find((p)=>p.id===latest.focusRequest?.id)?.center;if(point)result.focus(point);}
      state.setRendererStatus('ready');
    }).catch(() => { if (active) state.setRendererStatus('failed'); });
    return () => { active = false; controller?.dispose(); rendererRef.current = null; };
  }, [map,catalog]);

  useEffect(() => { rendererRef.current?.update(mode, ownership, selected, locale,provinceData); }, [mode, ownership, selected, locale,provinceData]);
  useEffect(()=>{rendererRef.current?.setReducedMotion(reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches);},[reducedMotion]);
  useEffect(()=>{rendererRef.current?.setQuality?.(graphics);},[graphics]);
  useEffect(()=>{rendererRef.current?.updateMilitary(military,navigation,selectedFormation,playerId);},[military,navigation,selectedFormation,playerId,locale]);
  // Den streckade vägen till landskapet under pekaren medan spelaren väljer mål.
  const marching=useUIStore((state)=>state.marching);
  useEffect(()=>{const {world,navigation:nodes}=useUIStore.getState(),force=selectedFormation?world?.military.formations[selectedFormation]:undefined;const plan=marching&&map&&world&&force&&hovered&&hovered!==force.location?marchPlan(world,map,nodes,force,hovered):null;rendererRef.current?.setPlan?.(plan&&typeof plan!=='string'?plan.points:[]);},[marching,hovered,selectedFormation,map]);
  const date=useUIStore((state)=>state.world?.date??null);
  useEffect(()=>{if(date)rendererRef.current?.setDate?.(date);},[date,status]);
  // Spelarens öppna riksmål som flaggor på kartan.
  const goalTargets=useMemo(()=>{const world=useUIStore.getState().world;if(!world?.playerId||world.military.exercise)return [];return goalProgress(world,interiorScenario(catalog),world.playerId).filter(item=>!item.done).flatMap(item=>item.provinces);},[economyRevision,playerId,catalog,ownership]);
  useEffect(()=>{rendererRef.current?.setGoals?.(goalTargets);},[goalTargets,status]);
  useEffect(()=>{rendererRef.current?.updateTradeRoute((tradeRoute??[]).map(id=>navigation[id]?.center??map?.provinces.find(p=>p.id===id)?.center).filter((p):p is [number,number]=>Boolean(p)));},[tradeRoute,navigation,map,status]);
  useEffect(()=>{if(!focusRequest)return;const currentNavigation=useUIStore.getState().navigation;const point=currentNavigation[focusRequest.id]?.center??map?.provinces.find((p)=>p.id===focusRequest.id)?.center;if(point)rendererRef.current?.focus(point,coveredLeft(hostRef.current));},[focusRequest,map]);
  useEffect(()=>{if(!playerId){framedPlayer.current=null;return;}if(status!=='ready'||!rendererRef.current||framedPlayer.current===playerId)return;
    framedPlayer.current=playerId;const state=useUIStore.getState();rendererRef.current.focusCountry(Object.keys(state.ownership).filter(id=>state.ownership[id]===playerId));
  },[playerId,status]);
  useEffect(()=>{
    const host=hostRef.current,stage=host?.parentElement,renderer=rendererRef.current;
    if(!host||!stage||!renderer)return;
    const overlays=[...stage.querySelectorAll<HTMLElement>('.map-corner,.trade-route-close')];
    const sync=()=>{const origin=host.getBoundingClientRect();renderer.setExclusions(overlays.map(element=>{const r=element.getBoundingClientRect();return {x:r.left-origin.left-6,y:r.top-origin.top-6,width:r.width+12,height:r.height+12};}));};
    const observer=new ResizeObserver(sync);observer.observe(host);overlays.forEach(element=>observer.observe(element));stage.addEventListener('toggle',sync,true);sync();
    return ()=>{observer.disconnect();stage.removeEventListener('toggle',sync,true);};
  },[status,locale,mode,tradeRoute]);
  const legend=mapLegend(mode);
  const hoveredProvince = map?.provinces.find((province) => province.id === hovered);
  const hoveredOwner=catalog.countries.find((country)=>country.id===(hoveredProvince?ownership[hoveredProvince.id]:null));

  return <section className="atlas-stage" aria-label={t('mapLabel')}>
    <div ref={hostRef} className="map-canvas" data-testid="map-host" data-marching={marching} />
    {status === 'loading' && <div className="atlas-loading" role="status">{t('loading')}</div>}
    <div className="map-corner">
      <details className="map-modes" ref={modesRef}><summary aria-label={t('mapModes')}>{t('mapModes')}: <b>{t(mode)}</b></summary><div>
        <div className="map-mode-bar" role="group" aria-label={t('mapModes')}>{mapModes.map((item) => <button key={item} title={item==='military'?t('forceMapReadability'):undefined} aria-pressed={item === mode} onClick={() => {useUIStore.getState().setMode(item);modesRef.current?.removeAttribute('open');}}>{t(item)}</button>)}</div>
        {legend.length>0&&<ul className="map-legend">{legend.map(item=><li key={item.key}><i style={{background:`#${item.color.toString(16).padStart(6,'0')}`}}/>{item.key.startsWith('good:')?balance.goods.find(g=>g.id===item.key.slice(5))?.name[locale]:t(item.key as Parameters<typeof translate>[1])}</li>)}</ul>}
        <p className="map-mode-note">{t(mode==='political'?'mapEstimatedNote':mode==='terrain'?'environmentEstimatedNote':mode==='economy'?'economyMapNote':mode==='trade'?'tradeMapNote':mode==='military'?'militaryMapNote':mode==='diplomacy'?'diplomacyMapNote':'identityMapNote')}</p>
      </div></details>
      <PlaceSearch/>
      <div className="map-tools" role="group" aria-label={t('mapTools')}>
        <button onClick={() => rendererRef.current?.zoom(1.4)} aria-label={t('zoomIn')} title={t('zoomIn')}>+</button>
        <button onClick={() => rendererRef.current?.zoom(1 / 1.4)} aria-label={t('zoomOut')} title={t('zoomOut')}>−</button>
        <button onClick={() => rendererRef.current?.reset()} aria-label={t('resetMap')} title={t('resetMap')}>⌖</button>
      </div>
    </div>
    {tradeRoute&&<button className="trade-route-close" onClick={()=>useUIStore.getState().setTradeRoute(null)}>{t('marketHideRoute')}</button>}
    {(hoveredProvince||!playerId)&&<div className="map-hover" aria-live="polite">{hoveredProvince ? `${hoveredProvince.name[locale]}${hoveredOwner ? ` · ${hoveredOwner.name[locale]}`:''}` : t('mapHint')}</div>}
    {(status === 'failed' || worker === 'failed') && <div className="map-error" role="alert">{t(worker === 'failed' ? 'errorWorker' : 'errorRenderer')}</div>}
  </section>;
}
