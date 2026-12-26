// Rummen vid kartans kant: riket, landskapet, översikten och världen. Ett i taget, och kartan syns alltid bredvid.
import type { ReturnTypeOfCatalog } from './catalogTypes';
import { Icon, type IconName } from './icons';
import { RealmArms } from './RealmArms';
import { useUIStore, type CountryTab } from './store';
import { translate, type TextKey } from './i18n';
import { pendingPlayerEvent } from '../sim/systems/events';
import { CountryPanel } from './CountryPanel';
import { CountryGovernment, ProvinceDevelopment } from './GamePanels';
import { PopulationPanel } from './PopulationPanel';
import { ProvinceBuildings } from './ProvinceBuildings';
import { ProvinceInterior } from './InteriorPanels';
import { SituationOverview } from './SituationOverview';
import { WorldChronicle } from './WorldChronicle';
import { ProvinceFacts } from './ProvinceFacts';
import { AboutMap } from './AboutMap';

/** Rikets rum och de underrubriker som hör till vart och ett. */
export const ROOM_TABS: Record<'government' | 'economy' | 'military' | 'diplomacy' | 'events', CountryTab[]> = {
  government: ['government', 'politics', 'religion', 'culture', 'technology', 'traditions'],
  economy: ['economy', 'trade'], military: ['military'], diplomacy: ['diplomacy'], events: ['events'],
};
export const roomOf = (tab: CountryTab) => (Object.keys(ROOM_TABS) as (keyof typeof ROOM_TABS)[]).find((key) => ROOM_TABS[key].includes(tab)) ?? 'government';
const RAIL: { key: keyof typeof ROOM_TABS | 'overview' | 'world'; icon: IconName; label: TextKey }[] = [
  { key: 'overview', icon: 'star', label: 'roomOverview' }, { key: 'government', icon: 'crown', label: 'roomRealm' }, { key: 'economy', icon: 'coin', label: 'economy' }, { key: 'military', icon: 'swords', label: 'military' },
  { key: 'diplomacy', icon: 'hands', label: 'diplomacy' }, { key: 'events', icon: 'scroll', label: 'events' }, { key: 'world', icon: 'globe', label: 'roomWorld' },
];

export function RoomRail() {
  const world = useUIStore((s) => s.world), room = useUIStore((s) => s.room), tab = useUIStore((s) => s.countryTab), locale = useUIStore((s) => s.locale), t = (k: TextKey) => translate(locale, k);
  if (!world) return null;
  const waiting = Boolean(pendingPlayerEvent(world)), offers = world.playerId ? world.ai.peaceOffers.filter((o) => o.to === world.playerId).length + world.ai.diplomaticOffers.filter((o) => o.to === world.playerId).length : 0;
  const active = room === 'realm' ? roomOf(tab) : room;
  function open(key: (typeof RAIL)[number]['key']) {
    const s = useUIStore.getState();
    if (active === key && !(room === 'realm' && s.selectedCountry !== s.world?.playerId)) { s.openRoom(null); return; }
    if (key === 'overview' || key === 'world') { s.openRoom(key); return; }
    if (s.world?.playerId) s.selectCountry(s.world.playerId);
    s.openRoom('realm', key);
  }
  return <nav className="room-rail" aria-label={t('rooms')}>{RAIL.filter((item) => world.playerId || item.key === 'world').map(({ key, icon, label }) =>
    <button key={key} data-room={key} aria-pressed={active === key} className={key === 'events' && waiting || key === 'diplomacy' && offers ? 'is-waiting' : undefined} onClick={() => open(key)}><Icon name={icon} /><small>{t(label)}</small></button>)}</nav>;
}

export function RoomPanel({ catalog }: { catalog: ReturnTypeOfCatalog }) {
  const room = useUIStore((s) => s.room), locale = useUIStore((s) => s.locale), map = useUIStore((s) => s.map), provinceId = useUIStore((s) => s.selectedProvince), selected = useUIStore((s) => s.selectedCountry), player = useUIStore((s) => s.world?.playerId ?? null), ownership = useUIStore((s) => s.ownership);
  const t = (k: TextKey) => translate(locale, k);
  if (!room) return null;
  const province = map?.provinces.find((p) => p.id === provinceId), record = catalog.countries.find((c) => c.id === (room === 'province' ? (province ? ownership[province.id] : null) : selected ?? player));
  const title = room === 'realm' ? record?.name[locale] ?? t('roomRealm') : room === 'province' ? province?.name[locale] ?? t('roomProvince') : t(room === 'overview' ? 'roomOverview' : 'roomWorld');
  return <aside className={`room-panel is-${room}`} data-testid="room-panel" aria-label={title}>
    <header className="room-head">{(room === 'realm' || room === 'province') && record && <RealmArms country={record} large />}<span><h2>{title}</h2><small>{room === 'province' ? record?.name[locale] ?? t(province?.kind === 'sea' ? 'seaZone' : 'noOwner') : room === 'realm' && record && player && record.id !== player ? t('foreignRealm') : null}</small></span>
      <button className="room-close" aria-label={t('closeRoom')} onClick={() => useUIStore.getState().openRoom(null)}>×</button></header>
    {room === 'realm' && player && record && record.id !== player && <button className="room-return" onClick={() => useUIStore.getState().selectCountry(player)}>← {t('returnHome')}</button>}
    <div className="room-body" key={`${room}:${room === 'province' ? provinceId : ''}`}>
      {room === 'realm' && <CountryGovernment catalog={catalog} />}
      {room === 'overview' && <SituationOverview catalog={catalog} />}
      {room === 'province' && (province ? <><ProvinceDevelopment provinceId={province.id} /><ProvinceBuildings provinceId={province.id} /><PopulationPanel provinceId={province.id} /><ProvinceInterior catalog={catalog} provinceId={province.id} /><ProvinceFacts catalog={catalog} province={province} /></> : <p>{t('pickProvince')}</p>)}
      {room === 'world' && <><CountryPanel catalog={catalog} /><WorldChronicle catalog={catalog} /><AboutMap catalog={catalog} /></>}
    </div>
  </aside>;
}
