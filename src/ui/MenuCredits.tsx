// Medverkande (fas 6): källor och licenser för bilder, kartdata och riksvapen, så som CC BY-SA kräver.
import { useUIStore } from './store';
import { translate, type TextKey } from './i18n';
import { heraldryCredits } from './RealmArms';
import type { ReturnTypeOfCatalog } from './catalogTypes';

export function MenuCredits({ catalog }: { catalog: ReturnTypeOfCatalog }) {
  const locale = useUIStore((s) => s.locale);
  const t = (key: TextKey) => translate(locale, key);
  const realm = (id: string) => catalog.countries.find((c) => c.id === id)?.name[locale] ?? id;
  return <div className="menu-credits">
    <p>{t('creditsIntro')}</p>
    <h3>{t('creditsMapTitle')}</h3>
    <ul>
      <li><a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">Natural Earth</a> · {t('creditsNaturalEarth')}</li>
      <li><a href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">Terrain Tiles, AWS Open Data</a> · {t('creditsTerrain')} <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer">{t('creditsTerrainSources')}</a></li>
    </ul>
    <h3>{t('creditsArmsTitle')}</h3>
    <p className="model-note">{t('creditsArmsNote')}</p>
    <ul className="menu-credits-arms">
      {heraldryCredits.map((r) => <li key={r.countryId}>
        <strong>{realm(r.countryId)}</strong> · <a href={r.source} target="_blank" rel="noreferrer">{r.title}</a> · {r.author ?? t('creditsSeeFilePage')} · {r.licenseUrl ? <a href={r.licenseUrl} target="_blank" rel="noreferrer">{r.license}</a> : r.license}
      </li>)}
    </ul>
    <h3>{t('creditsOwnTitle')}</h3>
    <p>{t('creditsOwn')}</p>
  </div>;
}
