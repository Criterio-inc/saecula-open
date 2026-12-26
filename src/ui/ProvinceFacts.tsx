// Fakta om landskapet och var uppgifterna kommer ifrån. Ligger längst ned och hopfällt.
import type { ReturnTypeOfCatalog } from './catalogTypes';
import type { AtlasMap } from '../data/mapSchema';
import { useUIStore } from './store';
import { translate, type TextKey } from './i18n';
import { uniqueSourceLinks } from './sourceLinks';

export function ProvinceFacts({ catalog, province }: { catalog: ReturnTypeOfCatalog; province: AtlasMap['provinces'][number] }) {
  const world = useUIStore((s) => s.world), locale = useUIStore((s) => s.locale), map = useUIStore((s) => s.map), ownership = useUIStore((s) => s.ownership), t = (k: TextKey) => translate(locale, k);
  const name = (id: string | null | undefined) => catalog.countries.find((c) => c.id === id)?.name[locale], holder = world?.military.controllers[province.id];
  const region = map?.regions.find((r) => r.id === province.regionId), sources = uniqueSourceLinks(region?.source ?? [], catalog.sources), sea = province.kind === 'sea';
  return <details className="province-panel source-details" data-testid="province-panel"><summary>{t('provinceFacts')}</summary><dl>
    <dt>{t('owner')}</dt><dd>{name(ownership[province.id]) ?? t(sea ? 'notApplicable' : 'noOwner')}</dd>
    {!sea && <><dt>{t('militaryControl')}</dt><dd>{name(holder) ?? (world?.interior.rebellions[holder ?? ''] ? t('rebels') : t('noOwner'))}</dd></>}
    <dt>{t('terrain')}</dt><dd>{t(province.terrain)}</dd><dt>{t('climate')}</dt><dd>{t(province.climate)}</dd>
    <dt>{t('neighbors')}</dt><dd>{province.neighbors.length}</dd><dt>{t('port')}</dt><dd>{t(province.port ? 'yes' : 'no')}</dd>
    {!sea && <><dt>{t('confidence')}</dt><dd>{t(province.confidence === 'hög' ? 'high' : province.confidence === 'medel' ? 'medium' : 'low')}</dd></>}
  </dl><p className="source-note">{t('environmentModelNote')}</p>{sources.length > 0 && <div className="country-source-links">{sources.map((s) => <a key={s.url} href={s.url} target="_blank" rel="noreferrer">{s.publisher} ↗</a>)}</div>}</details>;
}
