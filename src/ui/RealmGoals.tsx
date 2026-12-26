// Rikets mål (fas 4): de närmaste målen med framsteg och belöning, och en knapp som visar målprovinsen på kartan.
import { useState } from 'react';
import { useUIStore } from './store';
import { translate, type TextKey } from './i18n';
import { goalProgress } from '../sim/systems/goals';
import { interiorScenario } from './InteriorPanels';
import type { ReturnTypeOfCatalog } from './catalogTypes';
import type { Goal } from '../data/goalSchema';

const VISIBLE = 4;

export function RealmGoals({ catalog }: { catalog: ReturnTypeOfCatalog }) {
  const world = useUIStore((s) => s.world);
  const locale = useUIStore((s) => s.locale);
  const [all, setAll] = useState(false);
  if (!world?.playerId || world.military.exercise) return null;
  const t = (key: TextKey) => translate(locale, key);
  const number = (n: number) => Math.round(n).toLocaleString(locale);
  const items = goalProgress(world, interiorScenario(catalog), world.playerId);
  const open = items.filter((i) => !i.done), done = items.filter((i) => i.done);
  const shown = all ? open : open.slice(0, VISIBLE);
  const rewards = (goal: Goal) => (['prestige', 'treasury', 'administration', 'diplomacy', 'military'] as const)
    .filter((k) => goal.reward[k] > 0)
    .map((k) => t(`goalReward${k[0]!.toUpperCase()}${k.slice(1)}` as TextKey).replace('{n}', number(goal.reward[k])))
    .join(' · ');
  return <section className="realm-goals" data-testid="realm-goals" aria-label={t('goalsTitle')}>
    <header><span className="eyebrow">{t('goalsTitle')}</span><span>{done.length} / {items.length}</span></header>
    <ol>
      {shown.map(({ goal, current, target, provinces }) => <li key={goal.id} data-goal-id={goal.id}>
        <div className="goal-text"><strong>{t(goal.titleKey as TextKey)}</strong><p>{t(goal.bodyKey as TextKey).replace('{n}', number(target))}</p></div>
        <div className="goal-progress" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(current, target)}><i style={{ width: `${Math.min(100, (current / target) * 100)}%` }} /></div>
        <div className="goal-footer">
          <small>{t('goalsProgress').replace('{current}', number(Math.min(current, target))).replace('{target}', number(target))}</small>
          <small className="goal-reward" title={t('goalsReward')}>{rewards(goal)}</small>
          {provinces[0] && <button onClick={() => { useUIStore.getState().selectProvince(provinces[0]!); useUIStore.getState().focusLocation(provinces[0]!); }}>{t('goalsShow')} <span aria-hidden="true">↗</span></button>}
        </div>
      </li>)}
    </ol>
    {open.length > VISIBLE && <button className="goal-more" onClick={() => setAll(!all)}>{all ? '−' : `+ ${open.length - VISIBLE}`}</button>}
    {done.length > 0 && <details className="goal-done"><summary>{t('goalsDone')} ({done.length})</summary><ul>{done.map(({ goal }) => <li key={goal.id}>✓ {t(goal.titleKey as TextKey)}</li>)}</ul></details>}
  </section>;
}
