// Rikets inkomster och utgifter en vanlig månad. Bara det som faktiskt händer visas, resten finns i bokföringen.
import { useUIStore } from './store';
import {dec,translate, type TextKey} from './i18n';
import { balance, diplomacyBalance, militaryBalance } from '../data/scenario';
import { economyBreakdown } from '../sim/systems/economy';
import { treasuryTip } from './GameBar';

export function EconomySummary({ countryId }: { countryId: string }) {
  const world = useUIStore((s) => s.world), locale = useUIStore((s) => s.locale), t = (key: TextKey) => translate(locale, key);
  const country = world?.countries[countryId]; if (!world || !country) return null;
  const f = economyBreakdown(world, countryId, balance, militaryBalance, undefined, diplomacyBalance), money = (n: number) => (n / 100).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const income: [TextKey, number, string?][] = [['tax', f.tax, `${t('taxFormulaTip')} × ${dec(Math.max(.1, 1 + country.modifiers.tax),locale,3)}`], ['production', f.production, t('productionFormulaTip')], ['trade', f.trade], ['diplomacyIncoming', f.diplomacyIncoming]];
  const costs: [TextKey, number, string?][] = [['administrationCost', f.administration, `(${balance.administrationBase / 100} + ${f.provinceIds.length} × ${balance.administrationPerProvince / 100}) × ${dec(Math.max(.25, 1 - country.modifiers.administration),locale,3)}`], ['armyMaintenance', f.armyMaintenance, t('maintenanceTip')], ['fleetMaintenance', f.fleetMaintenance, t('maintenanceTip')], ['fortMaintenance', f.fortMaintenance, t('fortMaintenanceTip')], ['advisorCost', f.advisors, t('advisorCostTip')], ['marketImports', f.marketImports], ['marketFreightForecast', f.marketFreight], ['diplomacyOutgoing', f.diplomacyOutgoing], ['interest', f.interest, `${country.loans} × ${balance.loanPrincipal / 100} × ${balance.loanMonthlyInterest}`]];
  const list = (rows: [TextKey, number, string?][], sign: string) => rows.filter(([, value]) => value).map(([key, value, tip]) => <div key={key} title={tip}><dt>{t(key)}</dt><dd>{sign}{money(value)}</dd></div>);
  return <div className="economy-summary" data-testid="economy-summary">
    <h3>{t('economyIncome')} <b>{money(f.income)}</b></h3><dl>{list(income, '+')}</dl>
    <h3>{t('economyCosts')} <b>{money(f.expenses)}</b></h3><dl>{list(costs, '−')}</dl>
    <p className={`economy-net ${f.net < 0 ? 'is-bad' : 'is-good'}`}><span>{t('monthlyNet')}</span><b>{f.net >= 0 ? '+' : '−'}{money(Math.abs(f.net))}</b></p>
    {(country.loans > 0 || country.inflation > 0) && <dl>{country.loans > 0 && <div title={`${balance.loanPrincipal / 100} ${t('coinsPerLoan')}`}><dt>{t('loans')}</dt><dd>{country.loans}</dd></div>}{country.inflation > 0 && <div title={t('inflationTip')}><dt>{t('inflation')}</dt><dd>{country.inflation.toLocaleString(locale)} %</dd></div>}</dl>}
    <details className="source-details"><summary>{t('treasuryLedger')}</summary><pre>{treasuryTip(country, locale, t)}</pre></details>
  </div>;
}
