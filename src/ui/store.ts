import type {Navigation} from '../data/militarySchema';
import { create } from 'zustand';
import type { Locale } from '../data/schema';
import type { AtlasMap } from '../data/mapSchema';
import type { MapMode } from '../render/mapModes';
import type {World} from '../data/worldSchema';
import type {Snapshot} from '../sim/protocol';
import {readPreferences,savePreferences,type Preferences} from './preferences';
import type {MigrationReport} from '../save/migrations';

export type CountryTab='government'|'economy'|'military'|'diplomacy'|'politics'|'religion'|'culture'|'technology'|'traditions'|'trade'|'events';
/** Rummen vid kartans kant. Ett i taget är öppet, eller inget. */
export type Room='realm'|'province'|'overview'|'world';
export type EngineStatus = 'loading' | 'ready' | 'failed';
export interface DemoJourneyState {playerId:string;fingerprint:string;seed:number;startDate:string;step:number;visited:boolean;open:boolean;collapsed:boolean;}
interface UIState {
  demoJourney:DemoJourneyState|null;
  setDemoJourney:(value:DemoJourneyState|null)=>void;
  campaignLabel:string|null;
  setCampaignLabel:(value:string|null)=>void;
  migrationNotice:{report:MigrationReport;original:Uint8Array}|null;
  setMigrationNotice:(value:{report:MigrationReport;original:Uint8Array}|null)=>void;
  autosaveStatus:'idle'|'saving'|'saved'|'failed';
  setAutosaveStatus:(value:'idle'|'saving'|'saved'|'failed')=>void;
  screen:'home'|'atlas';
  setScreen:(screen:'home'|'atlas')=>void;
  guideOpen:boolean;
  setGuideOpen:(open:boolean)=>void;
  feedbackOpen:boolean;
  setFeedbackOpen:(open:boolean)=>void;
  preferences:Preferences;
  setPreferences:(value:Partial<Preferences>)=>void;
  locale: Locale;
  rendererStatus: EngineStatus;
  workerStatus: EngineStatus;
  checking: boolean;
  verified: boolean;
  map: AtlasMap | null;
  mode: MapMode;
  selectedProvince: string | null;
  selectedCountry: string | null;
  hoveredProvince: string | null;
  zoom: number;
  ownership: Record<string, string | null>;
  world:World|null;
  navigation:Navigation;
  tradeRoute:string[]|null;
  setTradeRoute:(route:string[]|null)=>void;
  focusRequest:{id:string;revision:number}|null;
  focusLocation:(id:string)=>void;
  selectedFormation:string|null;
  eventOpen:boolean;
  setEventOpen:(open:boolean)=>void;
  countryTab:CountryTab;
  setCountryTab:(tab:CountryTab)=>void;
  room:Room|null;
  /** Öppnar ett rum och stänger det som var öppet. Med flik väljs också vilken del av riket som visas. */
  openRoom:(room:Room|null,tab?:CountryTab)=>void;
  menuOpen:boolean;
  setMenuOpen:(open:boolean)=>void;
  selectFormation:(id:string|null)=>void;
  /** Nästa klick på kartan är målet för den valda hären. */
  marching:boolean;
  setMarching:(marching:boolean)=>void;
  viewRevision:number;
  actionError:string|null;
  setActionError:(error:string|null)=>void;
  setSnapshot:(snapshot:Snapshot,forceView?:boolean)=>void;
  setLocale: (locale: Locale) => void;
  setRendererStatus: (status: EngineStatus) => void;
  setWorkerStatus: (status: EngineStatus) => void;
  setChecking: (checking: boolean) => void;
  setVerified: (verified: boolean) => void;
  setMap: (map: AtlasMap) => void;
  setMode: (mode: MapMode) => void;
  selectProvince: (id: string | null) => void;
  selectCountry: (id: string | null) => void;
  hoverProvince: (id: string | null) => void;
  setZoom: (zoom: number) => void;
  setOwnership: (ownership: Record<string, string | null>) => void;
}

export const useUIStore = create<UIState>((set) => ({
  demoJourney:null,setDemoJourney:(demoJourney)=>set({demoJourney}),
  campaignLabel:null,setCampaignLabel:(campaignLabel)=>set({campaignLabel}),
  migrationNotice:null,setMigrationNotice:(migrationNotice)=>set({migrationNotice}),
  autosaveStatus:'idle',setAutosaveStatus:(autosaveStatus)=>set({autosaveStatus}),
  screen:'home',setScreen:(screen)=>set({screen}),guideOpen:false,setGuideOpen:(guideOpen)=>set({guideOpen}),
  tradeRoute:null,setTradeRoute:(tradeRoute)=>set({tradeRoute}),
  feedbackOpen:false,setFeedbackOpen:(feedbackOpen)=>set({feedbackOpen}),
  preferences:readPreferences(),setPreferences:(value)=>set(state=>{const preferences={...state.preferences,...value};savePreferences(preferences);return {preferences,locale:preferences.locale};}),
  locale: readPreferences().locale, rendererStatus: 'loading', workerStatus: 'loading', checking: false, verified: false,
  map: null, mode: 'political', selectedProvince: null, selectedCountry: null, hoveredProvince: null, zoom: 100, ownership: {},world:null,navigation:{},focusRequest:null,selectedFormation:null,eventOpen:false,countryTab:'government',viewRevision:0,actionError:null,
  setEventOpen:(eventOpen)=>set({eventOpen}),
  focusLocation:(id)=>set((state)=>({focusRequest:{id,revision:(state.focusRequest?.revision??0)+1}})),
  setCountryTab:(countryTab)=>set({countryTab}),
  room:null,openRoom:(room,tab)=>set({room,menuOpen:false,...(tab?{countryTab:tab}:{})}),menuOpen:false,setMenuOpen:(menuOpen)=>set({menuOpen}),
  marching:false,setMarching:(marching)=>set({marching,...(marching?{actionError:null}:{})}),
  selectFormation:(selectedFormation)=>set({selectedFormation,marching:false,...(selectedFormation?{countryTab:'military' as const}:{})}),
  setActionError:(actionError)=>set({actionError}),
  setSnapshot:(snapshot,forceView=false)=>set((state)=>{const incoming=snapshot.ownership??state.ownership;const same=Object.keys(incoming).length===Object.keys(state.ownership).length&&Object.keys(incoming).every((id)=>incoming[id]===state.ownership[id]);return {world:snapshot.world??null,...(snapshot.navigation?{navigation:snapshot.navigation}:{}),ownership:same?state.ownership:incoming,viewRevision:state.viewRevision+(forceView||snapshot.world?.economyRevision!==state.world?.economyRevision||snapshot.world?.playerId!==state.world?.playerId?1:0)};}),
  setLocale: (locale) => set(state=>{const preferences={...state.preferences,locale};savePreferences(preferences);return {locale,preferences};}),
  setRendererStatus: (rendererStatus) => set({ rendererStatus }),
  setWorkerStatus: (workerStatus) => set({ workerStatus }),
  setChecking: (checking) => set({ checking }),
  setVerified: (verified) => set({ verified }),
  setMap: (map) => set({ map }),
  setMode: (mode) => set({ mode }),
  selectProvince: (selectedProvince) => set((state)=>({ selectedProvince,...(selectedProvince?{selectedCountry:state.ownership[selectedProvince]??null}:{}) })),
  selectCountry: (selectedCountry) => set({ selectedCountry }),
  hoverProvince: (hoveredProvince) => set({ hoveredProvince }),
  setZoom: (zoom) => set((state) => state.zoom === zoom ? state : { zoom }),
  setOwnership: (ownership) => set({ ownership }),
}));
