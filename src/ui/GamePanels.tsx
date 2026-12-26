import {warehouseProjection,localPrices,goodIndex} from '../sim/systems/market/model';
import {workforceFactor} from '../sim/systems/population/people';
import {DevelopmentDecision,type DevelopmentKind} from './DevelopmentDecision';
import {realmRank,stabilityCost} from '../sim/systems/civic';
import {EventsPanel} from './EventPanels';
import {TradePanel} from './TradePanel';
import {PoliticsPanel,IdentityPanel,TechnologyPanel,TraditionsPanel} from './InteriorPanels';
import {DiplomacyPanel} from './DiplomacyPanel';
import {MilitaryPanel} from './MilitaryPanel';
import {useEffect,useState} from 'react';
import type {ReturnTypeOfCatalog} from './catalogTypes';
import {useUIStore,type CountryTab} from './store';
import {dec,translate,type TextKey} from './i18n';
import {balance,rulerCatalog,militaryBalance,diplomacyBalance} from '../data/scenario';
import {economyBreakdown,provinceIncome,provinceLocalFactor,developmentQuote} from '../sim/systems/economy';
import {ageRange} from '../sim/calendar';
import {sendGame} from './gameBridge';
import {ROOM_TABS,roomOf} from './Rooms';
import {EconomySummary} from './EconomySummary';
import {IncomingOffers} from './IncomingOffers';
import {uniqueSourceLinks} from './sourceLinks';
import {CourtHead,Decrees,RulerLine} from './CourtPanel';
import {personOf} from '../sim/systems/court/people';
const kinds=['administration','diplomacy','military'] as const;
function money(value:number,locale:string){return new Intl.NumberFormat(locale,{minimumFractionDigits:2,maximumFractionDigits:2}).format(value/100);}
function civicTraditionTip(t:(key:TextKey)=>string){const c=balance.civic;let text=t('republicanTraditionTip');for(const [key,value] of Object.entries({initial:c.initialRepublicanTradition,recovery:c.traditionRecovery,exhaustion:c.traditionExhaustion,reform:c.traditionReformCost,stability:c.traditionStabilityPenalty*100,unrest:c.traditionUnrest}))text=text.replaceAll(`{${key}}`,String(value));return text;}
export function CountryGovernment({catalog}:{catalog:ReturnTypeOfCatalog}){
  const world=useUIStore((state)=>state.world),selected=useUIStore((state)=>state.selectedCountry),locale=useUIStore((state)=>state.locale);
  const tab=useUIStore((state)=>state.countryTab),setTab=useUIStore((state)=>state.setCountryTab);const t=(key:TextKey)=>translate(locale,key);
  const country=selected?world?.countries[selected]:undefined;if(!world||!country)return null;
  const finance=economyBreakdown(world,country.id,balance,militaryBalance,undefined,diplomacyBalance),person=rulerCatalog.rulers.find((ruler)=>ruler.id===country.rulerId),regent=rulerCatalog.rulers.find((ruler)=>ruler.id===country.regentId),court=Boolean(rulerCatalog.court);
  const age=person?ageRange(world.date,person.birthDate,person.birthYear):null;
  const birthTip=person?.birthDate??(person?.birthYear?`${t('birthYearOnly')}: ${person.birthYear}`:t('unresolved'));
  const record=catalog.countries.find((item)=>item.id===country.id)!;
  const governmentSource=rulerCatalog.governments.find((item)=>item.countryId===country.id);
  const rulerSources=uniqueSourceLinks([...(person?.source??[]),...(regent?.source??[]),...(governmentSource?.source??[])],rulerCatalog.sources);
  // Andra riken har inga egna rum i raden, så deras flikar samlas här.
  const tabs:CountryTab[]=world.playerId&&country.id!==world.playerId?['government','diplomacy','economy','military','politics','religion','technology']:ROOM_TABS[roomOf(tab)];
  const chronicle=world.log.filter((event)=>event.countryId===country.id||event.rulerId!==null&&[governmentSource?.rulerId,governmentSource?.regentId].includes(event.rulerId)).slice(-5);
  return <section className="government-panel" data-testid="government-panel">{tabs.length>1&&<nav className="country-tabs" aria-label={record.name[locale]}>{tabs.map((item)=><button key={item} aria-pressed={tab===item} onClick={()=>setTab(item)}>{t(item)}</button>)}</nav>}
    {tab==='diplomacy'&&<IncomingOffers catalog={catalog}/>}
    {tab==='events'?<EventsPanel/>:tab==='trade'?<TradePanel key={country.id}/>:tab==='politics'?<PoliticsPanel catalog={catalog}/>:tab==='religion'||tab==='culture'?<IdentityPanel catalog={catalog} kind={tab}/>:tab==='technology'?<TechnologyPanel catalog={catalog}/>:tab==='traditions'?<TraditionsPanel catalog={catalog}/>:tab==='diplomacy'?<DiplomacyPanel key={`${country.id}:${world.playerId}`} catalog={catalog}/>:tab==='military'?<MilitaryPanel catalog={catalog}/>:!finance.provinceIds.length?<p>{t('noTerritorialSimulation')}</p>:tab==='government'?<>
      <CourtHead countryId={country.id} catalog={catalog}/>
      <dl><dt>{t('gameRank')}</dt><dd title={t('rankModel').replaceAll('{first}',String(balance.civic.rankThresholds[0])).replace('{second}',String(balance.civic.rankThresholds[1]))}>{t(`gameRank_${realmRank(world,country.id,balance).rank}`)}</dd><dt>{t('government')}</dt><dd>{country.government?t(country.government):t('unresolved')}</dd>{!court&&<><dt>{t('ruler')}</dt><dd>{person?.name[locale]??t('unknownRuler')}</dd><dt>{t('age')}</dt><dd title={birthTip}>{age?(age[0]===age[1]?age[0]:`${age[0]}–${age[1]}`):t('unresolved')}</dd><dt>{t('dynasty')}</dt><dd>{person?.dynasty??t('unresolved')}</dd>{regent&&<><dt>{t('regent')}</dt><dd>{regent.name[locale]}</dd></>}<dt>{t('heir')}</dt><dd>{rulerCatalog.rulers.find((ruler)=>ruler.id===country.heirId)?.name[locale]??t('unknownHeir')}</dd></>}<dt>{t(country.republicanTradition===null?'legitimacy':'republicanTradition')}</dt><dd title={country.republicanTradition===null?t('legitimacyTip'):civicTraditionTip(t)}>{country.republicanTradition===null?country.legitimacy:dec(country.republicanTradition,locale,1)}</dd></dl>
      {world.interior.countries[country.id]?.politics.governmentOrigin==='gameplay'&&<p className="model-note">{t('politicsOrigin_gameplay')} · {world.interior.countries[country.id]!.politics.governmentChanged}</p>}
      <RulerLine countryId={country.id} color={record.color}/>
      <details className="source-details"><summary title={t('sourceCountTip')}>{t('rulerSources')} ({rulerSources.length})</summary><div className="country-source-links">{rulerSources.map((source)=><a key={source.url} href={source.url} target="_blank" rel="noreferrer">{source.publisher} ↗</a>)}</div></details>
      {chronicle.length>0&&<details className="source-details"><summary>{t('stateChronicle')}</summary>{chronicle.map((event,index)=><p key={`${event.date}:${index}`}>{event.date} · {t(event.type==='rulerDeath'?'rulerDeathSimulation':event.type==='accession'?'accessionSimulation':event.type==='unionEnds'?'unionEndsSimulation':'bankruptcySimulation')}{event.rulerId?` · ${personOf(world,rulerCatalog,event.rulerId)?.name[locale]??t('unresolved')}`:''}</p>)}</details>}
      {world.playerId===country.id&&<><button aria-label={t('raiseStability')} aria-describedby="stability-cost" onClick={()=>void sendGame({type:'raiseStability'})} title={`${stabilityCost(country,balance)} ${t('administration')} · ${t('stabilityTip')}`}>{t('raiseStability')}<small id="stability-cost" className="action-cost">{stabilityCost(country,balance)} {t('administration')} · {t('stability')} +1</small></button><div className="advisor-list">{kinds.map((kind)=><button key={kind} title={`${money(balance.advisorSalary,locale)} ${t('monthly')} · +${balance.advisorPower} ${t('monthlyGain')}`} onClick={()=>void sendGame({type:'advisor',kind,hire:!country.advisors[kind]})}>{t(kind)} · {t(country.advisors[kind]?'dismissAdvisor':'hireAdvisor')}<small className="action-cost">{t('decisionMonthlyChange')}: {country.advisors[kind]?'+':'−'}{money(balance.advisorSalary,locale)} · {country.advisors[kind]?'−':'+'}{balance.advisorPower} {t(kind)} {t('monthly')}</small></button>)}</div></>}
      <Decrees countryId={country.id}/>
    </>:<><EconomySummary countryId={country.id}/>
      {world.playerId===country.id&&<><label className="tax-select">{t('taxRate')}<select value={country.taxRate} title={t('taxRateTip')} onChange={(event)=>void sendGame({type:'setTaxRate',rate:event.target.value as 'low'|'normal'|'high'})}>{(['low','normal','high'] as const).map((rate)=><option key={rate} value={rate}>{t(`tax_${rate}`)}</option>)}</select></label><div className="loan-buttons"><button aria-label={t('takeLoan')} aria-describedby="take-loan-cost" onClick={()=>void sendGame({type:'loan',action:'take'})}>{t('takeLoan')}<small id="take-loan-cost" className="action-cost">+{money(balance.loanPrincipal,locale)} {t('coins')} · {money(Math.round(balance.loanPrincipal*balance.loanMonthlyInterest),locale)} {t('monthly')}</small></button><button aria-label={t('repayLoan')} aria-describedby="repay-loan-cost" onClick={()=>void sendGame({type:'loan',action:'repay'})}>{t('repayLoan')}<small id="repay-loan-cost" className="action-cost">−{money(balance.loanPrincipal,locale)} {t('coins')}</small></button></div></>}
    </>}
  </section>;
}
export function ProvinceDevelopment({provinceId}:{provinceId:string}){
  const world=useUIStore((state)=>state.world),locale=useUIStore((state)=>state.locale);const t=(key:TextKey)=>translate(locale,key);
  const [review,setReview]=useState<DevelopmentKind|null>(null);
  useEffect(()=>setReview(null),[provinceId]);
  const province=world?.provinces[provinceId],owner=world?.ownership[provinceId],country=owner?world?.countries[owner]:undefined;
  if(!world||!province||!province.development||!country)return null;
  const income=provinceIncome(province,country,balance,(world.military.controllers[provinceId]===country.id?1:.25)*(world.military.blockades[provinceId]?.length?.5:1),world.trade.prices),good=balance.goods.find((item)=>item.id===province.tradeGood);
  const physical=world.market&&!world.military.exercise?warehouseProjection(world,balance,provinceId):null,price=physical&&province.tradeGood?localPrices(world,balance,provinceId)[goodIndex(province.tradeGood)]??income.price:income.price;
  return <section className="province-development" data-testid="province-development"><span className="eyebrow">{t('development')}</span><dl><dt>{t('population')}</dt><dd title={t('populationTip')}>{province.population?.toLocaleString(locale)}</dd><dt>{t('tradeGood')}</dt><dd>{good?.name[locale]}</dd><dt>{t('tradePrice')}</dt><dd>{money(price,locale)}</dd><dt>{t(physical?'marketLocalSales':'monthlyProduction')}</dt><dd title={physical?t('productionFormulaTip'):`${income.quantity} × ${money(income.price,locale)} × ${dec(provinceLocalFactor(province),locale,3)} × ${world.military.controllers[provinceId]===country.id?1:.25} × ${world.military.blockades[provinceId]?.length?.5:1} × ${country.bankruptMonths?0.5:1} × ${dec((1+country.modifiers.production),locale,3)} × ${dec((1+province.infrastructure.production),locale,3)} × ${dec(workforceFactor(province,balance),locale,3)}`}>{money(physical?.spent??income.production,locale)}</dd><dt>{t('unrest')}</dt><dd title={t('unrestTip')}>{dec(province.unrest,locale,2)}</dd><dt>{t('autonomy')}</dt><dd title={t('autonomyTip')}>{province.autonomy}%</dd></dl>
    <div className="development-actions">{(['tax','production','manpower'] as const).map((kind)=>{const q=developmentQuote(world,world.playerId,provinceId,kind,balance);return <button key={kind} disabled={Boolean(q.error)} aria-haspopup="dialog" title={`${money(q.cost,locale)} ${t('coins')} + ${balance.developmentPowerCost} ${t(q.power)}${q.error?` · ${t(`error_${q.error}` as TextKey)}`:''}`} onClick={()=>setReview(kind)}>{t(kind)} <span title={t('developmentLevelTip')}>{province.development![kind]}</span> +<small>{money(q.cost,locale)} {t('coins')} · {balance.developmentPowerCost} {t(q.power)}</small></button>;})}</div>{review&&<DevelopmentDecision provinceId={provinceId} kind={review} onClose={()=>setReview(null)}/>}
  </section>;
}
