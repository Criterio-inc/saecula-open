import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { loadGameConfig } from './data/load';
import { translate, validateTranslations } from './ui/i18n';
import './ui/styles.css';
import './ui/tabletop.css';
import './ui/frame.css';

const host = document.getElementById('root');
if (!host) throw new Error('ROOT_MISSING');
const root = createRoot(host);
void (async()=>{try {
  validateTranslations();
  const config = loadGameConfig();
  root.render(<main className="startup-error" role="status"><h1>{config.name}</h1><p>{translate('sv','loading')}</p></main>);
  const [{App},{loadCountryCatalog},{validateScenarioData}]=await Promise.all([import('./ui/App'),import('./data/catalog'),import('./data/scenario')]);
  validateScenarioData();
  const catalog=loadCountryCatalog();
  root.render(<StrictMode><App config={config} catalog={catalog} /></StrictMode>);
  const [{routeExternalLinks},{runPerformanceProbe}]=await Promise.all([import('./ui/desktop'),import('./ui/perfProbe')]);
  routeExternalLinks();void runPerformanceProbe();
} catch {
  root.render(<main className="startup-error" role="alert"><h1>{translate('sv', 'errorHeading')}</h1><p>{translate('sv', 'errorConfig')}</p></main>);
}})();

// Krokar för skärmbilder och felsökning, bara i utvecklingsläge.
if (import.meta.env.DEV) void Promise.all([import('./ui/store'), import('./ui/gameBridge')]).then(([{ useUIStore }, { sendGame }]) => Object.assign(window, { saecula: { store: useUIStore, send: sendGame } }));
