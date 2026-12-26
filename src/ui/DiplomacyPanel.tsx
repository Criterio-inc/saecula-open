import {bestTerms} from '../sim/systems/diplomacy/settle';
import {useActionFeedback} from './useActionFeedback';
import {useState} from 'react';
import type {ReturnTypeOfCatalog} from './catalogTypes';
import {useUIStore} from './store';
import {dec,translate,type TextKey} from './i18n';
import {diplomacyBalance} from '../data/scenario';
import type {World} from '../data/worldSchema';
import {diplomaticActionSchema,casusSchema,emptyPeace,type PeaceTerms,type War,type DiplomaticAction} from '../data/diplomacySchema';
import {acceptance,relation,diplomatCount,activeWars,peaceAcceptance} from '../sim/systems/diplomacy/rules';
import {validatePeace} from '../sim/systems/diplomacy/commands';
import type {AtlasMap} from '../data/mapSchema';
// Pure rule helpers provide the same explanations as the worker. This object is
// only used by helpers that read balance data, never to mutate the UI world.
const model={diplomacy:diplomacyBalance};
function Reasons({items}:{items:{key:string;value:number}[]}){const locale=useUIStore((s)=>s.locale);return <dl className="score-reasons">{items.map((r)=><div key={r.key}><dt>{translate(locale,r.key as TextKey)}</dt><dd>{r.value>=0?'+':''}{dec(r.value,locale,1)}</dd></div>)}</dl>;}
function PeaceNegotiation({world,war,catalog,map}:{world:World;war:War;catalog:ReturnTypeOfCatalog;map:AtlasMap}){
 const locale=useUIStore((s)=>s.locale),t=(key:TextKey)=>translate(locale,key),actor=world.playerId!;
 const {run,pending,feedback}=useActionFeedback();
 const [beneficiary,setBeneficiary]=useState<'self'|'opponent'>('self'),[terms,setTerms]=useState<PeaceTerms>(emptyPeace);
 const other=actor===war.attacker?war.defender:war.attacker,winner=beneficiary==='self'?actor:other,loser=winner===war.attacker?war.defender:war.attacker;
 const losing=winner===war.attacker?war.defenders:war.attackers;
 const proposal=peaceAcceptance(world,model,war,winner,terms),error=validatePeace(world,model,war,winner,terms,beneficiary==='opponent');
 const best=bestTerms(world,model,war,actor);
 const name=(id:string)=>catalog.countries.find((c)=>c.id===id)?.name[locale]??t('unresolved');
 const provinces=map.provinces.filter((p)=>losing.includes(world.ownership[p.id]??''));
 const extinct=catalog.countries.filter((c)=>!Object.values(world.ownership).includes(c.id)&&Object.keys(world.ownership).some((id)=>world.diplomacy.homelands[id]===c.id&&world.ownership[id]===loser));
 function check(key:'provinces'|'releaseSubjects'|'releaseNations',id:string){setTerms((current)=>({...current,[key]:current[key].includes(id)?current[key].filter((p)=>p!==id):[...current[key],id]}));}
 return <details className="peace-editor" data-testid="peace-editor" open><summary>{t('negotiatePeace')}</summary><fieldset className="command-surface" disabled={pending}>
  {best?<div className="peace-quick"><p>{t('peaceBest')}</p><ul>{best.provinces.map((id)=><li key={id}>{map.provinces.find((p)=>p.id===id)?.name[locale]}</li>)}{best.reparations>0&&<li>{(best.reparations/100).toLocaleString(locale)} {t('coins')}</li>}{!best.provinces.length&&!best.reparations&&<li>{t('peaceWhiteOnly')}</li>}</ul><button className="is-primary" onClick={()=>void run({type:'offerPeace',warId:war.id,beneficiary:'self',terms:best})}>{t('peaceTakeBest')}</button></div>:<p className="peace-quick">{t('peaceNotYet')}</p>}
  <details className="peace-own"><summary>{t('peaceOwnTerms')}</summary>
  <label>{t('peaceBeneficiary')}<select aria-label={t('peaceBeneficiary')} value={beneficiary} onChange={(e)=>{setBeneficiary(e.target.value as 'self'|'opponent');setTerms(emptyPeace());}}><option value="self">{name(actor)}</option><option value="opponent">{name(other)}</option></select></label>
  <p className="model-note">{t('peaceTermsNote')}</p>
  <fieldset><legend>{t('peaceProvinces')}</legend><div className="peace-provinces">{provinces.map((p)=><label key={p.id}><input type="checkbox" checked={terms.provinces.includes(p.id)} onChange={()=>check('provinces',p.id)}/>{p.name[locale]}</label>)}</div></fieldset>
  <label>{t('peaceReparations')}<input aria-label={t('peaceReparations')} type="number" min="0" step="1" value={terms.reparations/100} onChange={(e)=>setTerms({...terms,reparations:Math.max(0,Math.round(Number(e.target.value)*100))})}/></label>
  {(['independence','annulAlliances','renounceRival','vassalize','tribute'] as const).map((key)=><label key={key}><input type="checkbox" checked={terms[key]} onChange={(e)=>setTerms({...terms,[key]:e.target.checked})}/>{t(`peace_${key}` as TextKey)}</label>)}
  <fieldset><legend>{t('peaceReleaseSubjects')}</legend>{Object.entries(world.diplomacy.subjects).filter(([,owner])=>owner===loser).map(([id])=><label key={id}><input type="checkbox" checked={terms.releaseSubjects.includes(id)} onChange={()=>check('releaseSubjects',id)}/>{name(id)}</label>)}</fieldset>
  <fieldset><legend>{t('peaceReleaseNations')}</legend>{extinct.map((c)=><label key={c.id}><input type="checkbox" checked={terms.releaseNations.includes(c.id)} onChange={()=>check('releaseNations',c.id)}/>{c.name[locale]}</label>)}</fieldset>
  <p data-testid="peace-acceptance">{t('peaceCostTotal')}: {proposal.cost} / 100 · {t('acceptanceScore')}: {dec(proposal.score,locale,1)}</p><Reasons items={proposal.reasons}/>
  {error&&<p className="model-note">{t(`error_${error}` as TextKey)}</p>}
  <button disabled={Boolean(error)} onClick={()=>void run({type:'offerPeace',warId:war.id,beneficiary,terms})}>{t('sendPeace')}</button></details>
 </fieldset>{feedback}</details>;
}
export function DiplomacyPanel({catalog}:{catalog:ReturnTypeOfCatalog}){
 const world=useUIStore((s)=>s.world),map=useUIStore((s)=>s.map),selected=useUIStore((s)=>s.selectedCountry),locale=useUIStore((s)=>s.locale),t=(key:TextKey)=>translate(locale,key);
 const {run,pending,feedback}=useActionFeedback();
 const [choice,setChoice]=useState(''),[action,setAction]=useState<DiplomaticAction>('improve'),[cause,setCause]=useState<War['cause']>('border'),[province,setProvince]=useState('');
 if(!world||!map)return null;const actor=world.playerId;if(!actor)return <p>{t('choosePlayerHint')}</p>;
 const targets=catalog.countries.filter((c)=>c.id!==actor&&Object.values(world.ownership).includes(c.id)),target=targets.some((c)=>c.id===choice)?choice:selected&&selected!==actor?selected:targets[0]?.id??'';
 const name=(id:string)=>catalog.countries.find((c)=>c.id===id)?.name[locale]??t('unresolved');
 const r=relation(world,actor,target),score=acceptance(world,model,actor,target,action),owned=map.provinces.filter((p)=>world.ownership[p.id]===target),targetProvince=owned.some((p)=>p.id===province)?province:owned[0]?.id??'';
 const wars=activeWars(world).filter((w)=>[...w.attackers,...w.defenders].includes(actor));
 return <section className="diplomacy-panel" data-testid="diplomacy-panel"><fieldset className="command-surface" disabled={pending}>
  <dl><dt>{t('diplomatsAvailable')}</dt><dd>{diplomatCount(world,actor,model)} / {diplomacyBalance.diplomats}</dd><dt>{t('reputation')}</dt><dd>{dec(world.diplomacy.reputation[actor]!,locale,1)}</dd><dt>{t('warExhaustion')}</dt><dd>{dec(world.diplomacy.exhaustion[actor]!,locale,2)} / {diplomacyBalance.exhaustionMaximum}</dd><dt>{t('overlord')}</dt><dd>{world.diplomacy.subjects[actor]?name(world.diplomacy.subjects[actor]!):t('noModelSubject')}</dd></dl>
  <label>{t('diplomaticTarget')}<select aria-label={t('diplomaticTarget')} value={target} onChange={(e)=>{setChoice(e.target.value);setProvince('');}}>{targets.map((c)=><option key={c.id} value={c.id}>{c.name[locale]}</option>)}</select></label>
  <dl><dt>{t('relations')}</dt><dd data-testid="relation-score">{dec(r.opinion,locale,1)}</dd><dt>{t('trust')}</dt><dd>{dec(r.trust,locale,1)}</dd><dt>{t('regionalThreat')}</dt><dd>{dec((world.diplomacy.threat[target]?.[actor]??0),locale,1)}</dd></dl>
  <label>{t('diplomaticAction')}<select aria-label={t('diplomaticAction')} value={action} onChange={(e)=>setAction(e.target.value as typeof action)}>{diplomaticActionSchema.options.map((a)=><option key={a} value={a}>{t(`dip_${a}` as TextKey)}</option>)}</select></label>
  <p>{t('diplomacyCostNote').replace('{power}',String(diplomacyBalance.actionPower)).replace('{days}',String(diplomacyBalance.missionDays))}</p>
  {['alliance','marriage','access','vassal','tribute','threaten'].includes(action)?<><p data-testid="diplomatic-acceptance">{t('acceptanceScore')}: {dec(score.score,locale,1)} · {t(score.score>0?'proposalAccepted':'proposalRejected')}</p><Reasons items={score.reasons}/></>:<p>{t('unilateralAction')}</p>}
  {action==='threaten'&&<label>{t('warGoal')}<select aria-label={t('threatGoal')} value={targetProvince} onChange={(e)=>setProvince(e.target.value)}>{owned.map((p)=><option key={p.id} value={p.id}>{p.name[locale]}</option>)}</select></label>}
  <button disabled={diplomatCount(world,actor,model)<=0} onClick={()=>void run({type:'diplomaticAction',targetId:target,action,...(action==='threaten'?{provinceId:targetProvince}:{})})}>{t('sendDiplomat')}</button>
  <details><summary>{t('diplomaticMissions')}</summary>{world.diplomacy.missions.filter((m)=>m.actor===actor).map((m)=><p key={m.id}>{t(`dip_${m.action}` as TextKey)} · {name(m.target)} · {m.remaining} {t('days')}</p>)}</details>
  <details><summary>{t('diplomaticTreaties')}</summary>{world.diplomacy.treaties.filter((a)=>a.a===actor||a.b===actor).map((a)=><p key={a.id}>{t(`dip_${a.type}` as TextKey)} · {name(a.a)} → {name(a.b)}{a.expires?` · ${a.expires}`:''}</p>)}{Object.entries(world.diplomacy.subjects).filter(([,id])=>id===actor).map(([id])=><p key={id}>{t('dip_vassal')} · {name(id)}</p>)}</details>
  <details className="war-declaration" data-testid="war-declaration"><summary>{t('declareWar')}</summary>
   <label>{t('warCause')}<select aria-label={t('warCause')} value={cause} onChange={(e)=>setCause(e.target.value as typeof cause)}>{casusSchema.options.map((c)=><option key={c} value={c}>{t(`cause_${c}` as TextKey)}</option>)}</select></label>
   <label>{t('warGoal')}<select aria-label={t('warGoal')} value={targetProvince} onChange={(e)=>setProvince(e.target.value)}>{owned.map((p)=><option key={p.id} value={p.id}>{p.name[locale]}</option>)}</select></label>
   <p className="model-note">{t('warCauseNote')}</p>{cause==='none'&&<p>{t('noCausePenalty').replace('{stability}',String(diplomacyBalance.noCauseStability)).replace('{prestige}',String(diplomacyBalance.noCausePrestige)).replace('{reputation}',String(diplomacyBalance.noCauseReputation))}</p>}
   <button onClick={()=>void run({type:'declareWar',targetId:target,cause,provinceId:targetProvince||null})}>{t('confirmWar')}</button>
  </details>
  <h3>{t('activeWars')}</h3>{!wars.length&&<p>{t('noActiveWars')}</p>}
  {wars.map((w)=><article key={w.id} className="war-card" data-testid="war-card" data-war-id={w.id}><h3>{name(w.attacker)} · {name(w.defender)}</h3><p>{t('attackers')}: {w.attackers.map(name).join(', ')}<br/>{t('defenders')}: {w.defenders.map(name).join(', ')}</p><dl><dt>{t('warGoal')}</dt><dd>{map.provinces.find((p)=>p.id===w.target)?.name[locale]??t(`cause_${w.cause}` as TextKey)}</dd><dt>{t('warScore')}</dt><dd data-testid="war-score">{w.score}</dd><dt>{t('warDuration')}</dt><dd>{w.days} {t('days')}</dd><dt>{t('occupations')}</dt><dd>{w.occupations.length}</dd><dt>{t('blockades')}</dt><dd>{w.blockades.length}</dd><dt>{t('warBattles')}</dt><dd>{w.battles.length}</dd></dl><p className="model-note">{t('warScoreNote')}</p>
   {world.diplomacy.peaceOffers.some((p)=>p.warId===w.id)&&<p role="status">{t('opponentSeeksPeace')}</p>}
   {[w.attacker,w.defender].includes(actor)&&<PeaceNegotiation key={`${w.id}:${actor}`} world={world} war={w} catalog={catalog} map={map}/>}
  </article>)}
  <details><summary>{t('threatAndCoalitions')}</summary><p>{t('coalitionNote').replace('{threshold}',String(diplomacyBalance.coalitionThreshold))}</p>{Object.entries(world.diplomacy.threat).filter(([,targets])=>(targets[actor]??0)>0).map(([id,targets])=><p key={id}>{name(id)}: {dec(targets[actor]!,locale,1)}</p>)}{Object.entries(world.diplomacy.coalitions).map(([id,members])=><p key={id}>{t('coalitionAgainst')} {name(id)}: {members.map(name).join(', ')}</p>)}</details>
  <details><summary>{t('diplomaticHistory')}</summary>{world.diplomacy.history.filter((h)=>h.actor===actor||h.target===actor).slice(-15).reverse().map((h,i)=><p key={`${h.date}:${i}`}>{h.date} · {name(h.actor)} → {name(h.target)} · {t(`dip_${h.action}` as TextKey)} · {t(h.accepted===null?'proposalPending':h.accepted?'proposalAccepted':'proposalRejected')}</p>)}</details>
 </fieldset>{feedback}</section>;
}
