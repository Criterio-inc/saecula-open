import {useRef,useState} from 'react';
import {sendGame} from './gameBridge';
import {useUIStore} from './store';
import {translate,type TextKey} from './i18n';
import type {GameAction} from '../worker/client';

/** Presentation-only command feedback; the worker validates and pays every order. */
export function useActionFeedback(){
 const locale=useUIStore((s)=>s.locale),[pending,setPending]=useState(false),[message,setMessage]=useState<TextKey|null>(null),lock=useRef(false),t=(k:TextKey)=>translate(locale,k);
 async function run(action:GameAction){if(lock.current)return null;lock.current=true;setPending(true);setMessage(null);try{const result=await sendGame(action);setMessage(result?'interiorDone':`error_${useUIStore.getState().actionError}` as TextKey);return result;}finally{lock.current=false;setPending(false);}}
 const feedback=<p className="local-action-feedback" role="status">{pending?t('interiorWorking'):message?(t(message)||t('actionFailed')):null}</p>;
 return {run,pending,feedback};
}
