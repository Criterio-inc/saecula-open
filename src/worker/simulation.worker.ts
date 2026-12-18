import { SimulationFoundation } from '../sim/engine';
import { pendingPlayerEvent } from '../sim/systems/events';

// postMessage kopierar svaret direkt, så motorn behöver inte kopiera världen först.
const engine = new SimulationFoundation({cloneSnapshots:false});
let previous=performance.now(),fractionalDays=0,lastPost=0;
// Hela världen skickas till fönstret högst var 400:e ms; varje sändning är flera megabyte som ska städas bort igen.
const POST_MS=400;
globalThis.onmessage = (event: MessageEvent<unknown>) => {
  globalThis.postMessage(engine.handle(event.data));
  if(typeof event.data==='object'&&event.data!==null&&'type' in event.data&&['loadCampaign','initialize','timeControl','restore'].includes(String(event.data.type))){previous=performance.now();fractionalDays=0;}
};
setInterval(()=>{
  const now=performance.now(),elapsed=Math.min(1000,Math.max(0,now-previous));previous=now;
  const session=engine.currentSession;
  if(!session||session.world.paused){fractionalDays=0;return;}
  fractionalDays+=elapsed/1000*session.scenario.balance.speedDaysPerSecond[session.world.speed-1]!;
  const days=Math.floor(fractionalDays);if(!days)return;fractionalDays-=days;
  const response=engine.handle({id:1,type:'advanceDays',days});
  // Paus, väntande händelse eller fel skickas direkt; annars samlas dagarna till nästa sändning.
  if(now-lastPost<POST_MS&&!session.world.paused&&!pendingPlayerEvent(session.world)&&response.type!=='error')return;
  lastPost=now;globalThis.postMessage({...response,id:0});
},200);
