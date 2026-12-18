import {useUIStore} from './store';
import {translate,type TextKey} from './i18n';
import type {ReturnTypeOfCatalog} from './catalogTypes';
import {balance,militaryBalance,diplomacyBalance} from '../data/scenario';
import {economyBreakdown,developmentQuote} from '../sim/systems/economy';

/** Routes the player to existing choices; no game order is issued here. */
export function openRealmPanel(tab:'economy'|'military'|'diplomacy'|'technology'|'politics'|'government'|'religion'|'culture'|'trade'){
 const state=useUIStore.getState(),player=state.world?.playerId;if(!player)return;
 state.selectCountry(player);state.setCountryTab(tab);
 requestAnimationFrame(()=>{const panel=document.querySelector<HTMLElement>('.government-panel');panel?.scrollIntoView({block:'start'});panel?.querySelector<HTMLElement>('.country-tabs button[aria-pressed=true]')?.focus({preventScroll:true});});
}
export function RealmDesk({catalog}:{catalog:ReturnTypeOfCatalog}){
 const world=useUIStore(s=>s.world),map=useUIStore(s=>s.map),selected=useUIStore(s=>s.selectedProvince),locale=useUIStore(s=>s.locale);
 const t=(key:TextKey)=>translate(locale,key),money=(n:number)=>(n/100).toLocaleString(locale,{minimumFractionDigits:2,maximumFractionDigits:2});
 if(!world?.playerId||!map)return null;
 const player=world.countries[world.playerId]!,realm=catalog.countries.find(c=>c.id===player.id),finance=economyBreakdown(world,player.id,balance,militaryBalance,undefined,diplomacyBalance);
 const province=map.provinces.find(p=>p.id===selected&&world.ownership[p.id]===player.id)??map.provinces.find(p=>p.kind==='land'&&world.ownership[p.id]===player.id);
 const quote=province?developmentQuote(world,player.id,province.id,'tax',balance):null;
 function inspectProvince(){if(!province)return;const state=useUIStore.getState();state.selectProvince(province.id);state.focusLocation(province.id);requestAnimationFrame(()=>{const target=document.querySelector<HTMLElement>('[data-testid="province-development"]');target?.scrollIntoView({block:'start'});target?.querySelector<HTMLElement>('button')?.focus({preventScroll:true});});}
 return <div className="realm-desk" data-testid="realm-desk">
  <div className="desk-masthead"><div><span className="eyebrow">{t('deskEyebrow')}</span><h2>{t('deskTitle')}</h2><p>{realm?.name[locale]} <span aria-hidden="true">·</span> {t('deskMotto')}</p></div><span className="desk-seal" aria-hidden="true">✧</span></div>
  <div className="desk-decisions">
   <button onClick={()=>openRealmPanel('economy')} data-testid="desk-economy"><span className="desk-number" aria-hidden="true">I</span><span><small>{t('monthlyNet')}</small><strong className={finance.net<0?'desk-negative':''}>{finance.net>=0?'+':''}{money(finance.net)}</strong><em>{t(finance.net<0?'deskBudgetConcern':'deskBudgetChoice')}</em><span className="desk-calculation">{t('deskIncomeExpense').replace('{income}',money(finance.income)).replace('{expenses}',money(finance.expenses))} <span aria-hidden="true">↗</span></span></span></button>
   <button onClick={inspectProvince} disabled={!province} data-testid="desk-development"><span className="desk-number" aria-hidden="true">II</span><span><small>{t('deskDevelop')}</small><strong>{province?t('deskGrowRealm'):t('deskNoProvince')}</strong><em>{t(province?'deskDevelopmentHint':'deskNoProvinceHint')}</em><span className="desk-calculation">{quote?t('deskTaxExample').replace('{cost}',money(quote.cost)).replace('{power}',String(balance.developmentPowerCost)):t('notApplicable')} <span aria-hidden="true">↗</span></span></span></button>
   <button onClick={()=>openRealmPanel('diplomacy')} data-testid="desk-diplomacy"><span className="desk-number" aria-hidden="true">III</span><span><small>{t('diplomacy')}</small><strong>{t('deskBuildRelations')}</strong><em>{t('deskDiplomacyChoice')}</em><span className="desk-calculation">{t('deskReviewTerms')} <span aria-hidden="true">↗</span></span></span></button>
  </div>
  <div className="realm-secondary-actions">
  <button className="politics-jump" data-testid="desk-politics" onClick={()=>openRealmPanel('politics')}><span>{t('politicsSeeCouncil')} ↗</span><small>{t('politicsDeskHint')}</small></button>
  <button className="market-jump" onClick={()=>openRealmPanel('trade')}>{t('marketOpen')} <span aria-hidden="true">↗</span>{world.market?.offers.some(o=>o.proposer!==player.id&&(o.seller===player.id||o.buyer===player.id))&&<strong>{t('marketOfferCount').replace('{count}',String(world.market.offers.filter(o=>o.proposer!==player.id&&(o.seller===player.id||o.buyer===player.id)).length))}</strong>}</button>
  <button className="population-jump" disabled={!province} onClick={()=>{if(!province)return;const state=useUIStore.getState();state.selectProvince(province.id);state.focusLocation(province.id);requestAnimationFrame(()=>{const panel=document.querySelector<HTMLElement>('[data-testid="population-panel"]');panel?.scrollIntoView({block:'start'});panel?.querySelector<HTMLElement>('summary')?.focus({preventScroll:true});});}}>{t('popOpen')} <span aria-hidden="true">↗</span></button>
  </div>
 </div>;
}
