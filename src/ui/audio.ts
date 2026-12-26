import {create} from 'zustand';
import {useUIStore} from './store';

export type AudioStatus='audioOff'|'audioStarting'|'audioPlaying'|'audioPaused'|'audioMuted'|'audioBlocked'|'audioFailed';
/** Stämningen som väljer musikstycke: menyn, fred eller krig. */
export type MusicMood='menu'|'peace'|'war';
export const useAudioStatus=create<{status:AudioStatus}>(()=>({status:'audioOff'}));
// Barockmusik från Suno, ett stycke per stämning, som loopar mjukt (filerna tonar in och ut).
const AUDIO=`${import.meta.env.BASE_URL}audio/`;
const MUSIC:Record<MusicMood,string>={menu:`${AUDIO}music-meny.m4a`,peace:`${AUDIO}music-fred.m4a`,war:`${AUDIO}music-krig.m4a`};
const FADE_MS=2500;
let music:HTMLAudioElement|undefined;
let mood:MusicMood='menu';
let attempt=0;
const status=(value:AudioStatus)=>useAudioStatus.setState({status:value});
const sourceFor=(value:MusicMood)=>MUSIC[value];

/** Tonar ut ett stycke som byts mot ett annat och släpper det sedan. */
function fadeOut(audio:HTMLAudioElement){
 const start=audio.volume,began=performance.now();
 const step=()=>{const k=Math.min(1,(performance.now()-began)/FADE_MS);audio.volume=start*(1-k);if(k<1&&!audio.paused)requestAnimationFrame(step);else audio.pause();};
 requestAnimationFrame(step);
}
function fadeIn(audio:HTMLAudioElement,target:number){
 const began=performance.now();audio.volume=0;
 const step=()=>{if(audio!==music)return;const k=Math.min(1,(performance.now()-began)/FADE_MS);audio.volume=target*k;if(k<1)requestAnimationFrame(step);};
 requestAnimationFrame(step);
}

export function pauseAudio(){attempt++;music?.pause();status(useUIStore.getState().preferences.soundEnabled?'audioPaused':'audioOff');}
export function requestAudio(){
 const p=useUIStore.getState().preferences;
 if(!p.soundEnabled){pauseAudio();return;}
 if(document.hidden){pauseAudio();return;}
 music??=new Audio(sourceFor(mood));music.loop=true;music.volume=p.musicVolume;
 if(p.musicVolume===0){music.pause();attempt++;status('audioMuted');return;}
 if(!music.paused){status('audioPlaying');return;}
 const current=++attempt;status('audioStarting');
 void music.play().then(()=>{if(current===attempt)status('audioPlaying');}).catch(error=>{
  if(current===attempt)status(error instanceof DOMException&&error.name==='NotAllowedError'?'audioBlocked':'audioFailed');
 });
}
/** Byter stycke med en mjuk övertoning när stämningen ändras. Samma fil fortsätter bara spela. */
export function setMusicMood(next:MusicMood){
 if(next===mood)return;
 mood=next;
 if(!music||music.src.endsWith(sourceFor(next)))return;
 const previous=music,p=useUIStore.getState().preferences,playing=!previous.paused;
 music=new Audio(sourceFor(next));music.loop=true;
 if(!playing){previous.pause();music.volume=p.musicVolume;return;}
 fadeOut(previous);
 const current=++attempt,incoming=music;
 void incoming.play().then(()=>{if(current===attempt)fadeIn(incoming,p.musicVolume);}).catch(()=>{if(current===attempt)status('audioFailed');});
}
export function setAudioEnabled(enabled:boolean){
 useUIStore.getState().setPreferences({soundEnabled:enabled});
 // Start within the click/change gesture, before React effects lose browser activation.
 requestAudio();
}
export type EffectName='paper-click'|'council-bell'|'march'|'battle'|'victory'|'defeat'|'war'|'peace'|'accession'|'heir'|'year'|'build';
let busyUntil=0;
/** Ett längre ljud i taget: när mycket händer samma dag hörs bara det viktigaste. */
export function playScene(file:EffectName,seconds=1.6){const now=performance.now();if(now<busyUntil)return;busyUntil=now+seconds*1000;playEffect(file);}
export function playEffect(file:EffectName){
 const p=useUIStore.getState().preferences;
 if(!p.soundEnabled||document.hidden||p.effectsVolume===0)return;
 const effect=new Audio(`${AUDIO}${file}.wav`);effect.volume=p.effectsVolume;
 void effect.play().catch(error=>status(error instanceof DOMException&&error.name==='NotAllowedError'?'audioBlocked':'audioFailed'));
}
export function testAudio(){setAudioEnabled(true);playEffect('council-bell');}
