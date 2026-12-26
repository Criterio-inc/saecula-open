// Om kartan och källorna: det spelaren sällan behöver men ska kunna hitta. Här ligger också felsökningen.
import type { ReturnTypeOfCatalog } from './catalogTypes';
import { useUIStore } from './store';
import { translate, type TextKey } from './i18n';
import { sendGame } from './gameBridge';
import { AiInspector } from './WorldChronicle';

export function AboutMap({ catalog }: { catalog: ReturnTypeOfCatalog }) {
  const locale = useUIStore((s) => s.locale), map = useUIStore((s) => s.map), ownership = useUIStore((s) => s.ownership), renderer = useUIStore((s) => s.rendererStatus), worker = useUIStore((s) => s.workerStatus), checking = useUIStore((s) => s.checking), verified = useUIStore((s) => s.verified), label = useUIStore((s) => s.campaignLabel);
  const t = (k: TextKey) => translate(locale, k), lands = map?.provinces.filter((p) => p.kind === 'land') ?? [], empty = lands.filter((p) => !ownership[p.id]).length;
  async function check() {
    const state = useUIStore.getState(); state.setChecking(true); state.setVerified(false);
    try { const snapshot = await sendGame({ type: 'inspect' }); if (!snapshot) throw new Error('NO_REPLY'); state.setWorkerStatus('ready'); state.setVerified(true); }
    catch { state.setWorkerStatus('failed'); } finally { state.setChecking(false); }
  }
  return <details className="about-map"><summary>{t('aboutMap')}</summary>
    <p>{t('aboutMapBody').replace('{lands}', String(lands.length)).replace('{seas}', String((map?.provinces.length ?? 0) - lands.length)).replace('{empty}', String(empty))}</p><p>{t('aboutModelBody')}</p>{label && <p>{t('customRules')}: {label}</p>}
    <details className="developer-tools"><summary>{t('troubleshooting')}</summary>
      <div className="status-row" data-testid="renderer-status" data-status={renderer}><span>{t('renderer')}</span><span className={`status ${renderer}`}><i />{t(renderer)}</span></div>
      <div className="status-row" data-testid="worker-status" data-status={worker}><span>{t('worker')}</span><span className={`status ${worker}`}><i />{t(worker)}</span></div>
      <button className="check-button" onClick={() => void check()} disabled={worker !== 'ready' || checking}>{t(checking ? 'checking' : 'check')}</button><p className="verification" aria-live="polite">{verified ? t('verifiedAtlas') : worker === 'failed' ? t('errorWorker') : null}</p>
      <AiInspector catalog={catalog} />
    </details>
  </details>;
}
