import { YearBook } from './YearBook';
import { useEffect } from 'react';
import type { GameConfig } from '../data/schema';
import atlasUrl from '../../data/map.json?url';
import { mapSchema } from '../data/mapSchema';
import { createSimulationClient, type SimulationClient } from '../worker/client';
import { useUIStore } from './store';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import { attachGameClient } from './gameBridge';
import { attachCampaignEnvironment, newCampaign, observeAutosave } from './campaign';
import { AudioController } from './AudioController';
import { CampaignMenu } from './CampaignMenu';
import { PlayerGuide } from './PlayerGuide';
import { FeedbackDialog } from './FeedbackDialog';
import { EventWindow } from './EventPanels';
import { GameBar } from './GameBar';
import { GameMenu } from './GameMenu';
import { MapView } from './MapView';
import { MapNotices } from './MapNotices';
import { NextStep, ProvinceCard, RealmPick } from './MapCards';
import { ArmyCard } from './ArmyCard';
import { DemoJourney, useJourneyOpen } from './DemoJourney';
import { RoomPanel, RoomRail } from './Rooms';

/** Spelets ram: en rad överst, kartan under den, ett rum i taget vid kanten och korten på kartan. */
export function App({ config, catalog }: { config: GameConfig; catalog: ReturnTypeOfCatalog }) {
  const screen = useUIStore((s) => s.screen), locale = useUIStore((s) => s.locale), room = useUIStore((s) => s.room), playing = useUIStore((s) => Boolean(s.world?.playerId)), exercise = useUIStore((s) => Boolean(s.world?.military.exercise));
  const army = useUIStore((s) => Boolean(s.selectedFormation && s.world?.military.formations[s.selectedFormation]));
  const learning = useJourneyOpen(), worker = useUIStore((s) => s.workerStatus), renderer = useUIStore((s) => s.rendererStatus);

  useEffect(() => { document.documentElement.lang = locale; document.title = config.name; }, [locale, config.name]);
  useEffect(() => {
    let active = true, client: SimulationClient | undefined;
    const abort = new AbortController(), state = useUIStore.getState();
    state.setWorkerStatus('loading');
    void (async () => {
      const response = await fetch(atlasUrl, { signal: abort.signal });
      if (!response.ok) throw new Error('MAP_LOAD_FAILED');
      const atlas = mapSchema.parse(await response.json());
      if (!active) return;
      state.setMap(atlas);
      client = createSimulationClient();
      attachGameClient(client);
      client.subscribe((snapshot) => { if (active) { state.setSnapshot(snapshot); observeAutosave(snapshot); } });
      client.subscribeFailure(() => { if (active) state.setWorkerStatus('failed'); });
      attachCampaignEnvironment({ client, map: atlas, catalog, config });
      await newCampaign();
      if (active) { state.setScreen('home'); state.setWorkerStatus('ready'); }
    })().catch(() => { if (active) state.setWorkerStatus('failed'); });
    return () => { active = false; abort.abort(); client?.dispose(); attachGameClient(null); attachCampaignEnvironment(null); };
  }, [config, catalog]);

  return <><AudioController /><CampaignMenu config={config} catalog={catalog} /><PlayerGuide trigger={false} /><FeedbackDialog name={config.name} catalog={catalog} />
    <div className={`atlas-app${playing ? ' is-playing' : ''}${room ? ` has-room room-${room}` : ''}`} data-worker={worker} data-renderer={renderer} hidden={screen !== 'atlas'}>
      <GameBar catalog={catalog} config={config} />
      <main className="table">
        <MapView catalog={catalog} />
        <RoomRail />
        <RoomPanel catalog={catalog} />
        <MapNotices catalog={catalog} />
        <div className="card-dock is-left">{playing ? army ? <ArmyCard catalog={catalog} /> : <ProvinceCard catalog={catalog} /> : <RealmPick catalog={catalog} />}</div>
        <div className="card-dock is-right">{learning ? <DemoJourney /> : playing && !exercise ? <NextStep catalog={catalog} /> : null}</div>
        <GameMenu config={config} catalog={catalog} />
      </main>
      <EventWindow catalog={catalog} />
      <YearBook catalog={catalog} />
    </div></>;
}
