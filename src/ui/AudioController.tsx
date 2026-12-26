import {useEffect} from 'react';
import {useUIStore} from './store';
import {pauseAudio,playEffect,requestAudio,setMusicMood} from './audio';

export function AudioController(){
 // Krigsmusik när spelarens rike är i krig, menymusik på startsidan, annars fredens musik.
 const mood=useUIStore(s=>{const w=s.world,me=w?.playerId;if(s.screen==='home'||!me)return 'menu' as const;return Object.values(w.diplomacy.wars).some(war=>!war.ended&&(war.attackers.includes(me)||war.defenders.includes(me)))?'war' as const:'peace' as const;});
 const preferences=useUIStore(s=>s.preferences),pending=useUIStore(s=>s.world?.events.pending.find(e=>e.countryId===s.world?.playerId)?.id??null);
 useEffect(()=>{document.documentElement.dataset.reduceMotion=String(preferences.reduceMotion);},[preferences.reduceMotion]);
 useEffect(()=>{requestAudio();},[preferences.soundEnabled,preferences.musicVolume]);
 useEffect(()=>{
  const visibility=()=>{if(document.hidden)pauseAudio();else requestAudio();};
  const click=(event:MouseEvent)=>{
   if(!(event.target instanceof Element)||!event.target.closest('button,select,summary,input'))return;
   requestAudio();
   if(event.target.closest('button,select,summary')&&!event.target.closest('[data-audio-test]'))playEffect('paper-click');
  };
  document.addEventListener('visibilitychange',visibility);document.addEventListener('click',click);
  return ()=>{document.removeEventListener('visibilitychange',visibility);document.removeEventListener('click',click);pauseAudio();};
 },[]);
 useEffect(()=>{if(pending)playEffect('council-bell');},[pending]);
 useEffect(()=>{setMusicMood(mood);},[mood]);
 return null;
}
