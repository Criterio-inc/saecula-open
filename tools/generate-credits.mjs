import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
const rows = [];
const notices = [];
const previousCredits = existsSync(join(root, 'CREDITS.md')) ? readFileSync(join(root, 'CREDITS.md'), 'utf8') : '';
for (const [path, info] of Object.entries(lock.packages)) {
  if (!path) continue;
  const name = path.replace(/^node_modules\//, '');
  rows.push(`| ${name} | ${info.version} | ${info.license ?? 'Se paketet'} | [npm](https://www.npmjs.com/package/${name}) |`);
  const dir = join(root, path);
  if (!existsSync(dir)) continue;
  const files = readdirSync(dir).filter((file) => /^(licen[cs]e|notice|copying)(\.|$)/i.test(file));
  for (const file of files) {
    notices.push(`\n${'='.repeat(72)}\n${name} ${info.version} — ${file}\n${'='.repeat(72)}\n${readFileSync(join(dir, file), 'utf8')}\n`);
  }
}
const intro = `# Källor, resurser och licenser

## Egna resurser
Speltexter, stilmallar, atlasdekorationer och kod i Fas 0 är skapade för projektet. Inga externa kartor, illustrationer, ikoner, ljud eller typsnitt har importerats. Typsnitt väljs från operativsystemets befintliga serif- och systemfonter; inga fontfiler distribueras. Kompassen och kartnätet ritas av projektets egen kod.

## Historiska data
Inga externa historiska data används i Fas 0. Natural Earth är en föreslagen framtida källa, ännu inte importerad. Faktiska dataset ska få källa, version, licens och attribution här innan de används. Se DATA_SOURCES.md.

## Programbibliotek
Tabellen nedan kommer från den låsta installationen i package-lock.json och inkluderar indirekta samt plattformsspecifika valfria paket. Spelbiblioteken är PixiJS, React, React DOM, Zustand och zod. Övriga paket är utvecklingsverktyg eller deras beroenden.

MIT och ISC kräver att ursprungliga rättighets- och licenstexter bevaras. BSD-3-Clause kräver även att villkoren och ansvarsfriskrivningen följer med. Apache-2.0 kräver licenstext och tillämpliga notices; ändringar ska markeras. MPL-2.0 gäller byggverktyget lightningcss och dess plattformsvarianter; dess källfiler har inte ändrats. [Originalkälla](https://github.com/parcel-bundler/lightningcss).

Fullständiga licens- och notice-texter för installerade paket finns i public/THIRD_PARTY_NOTICES.txt, som följer med i det byggda spelet. Plattformspaket som inte installerats redovisas i tabellen men distribueras inte i spelet. Vid framtida distribution av verktyg eller andra plattformspaket ska deras licensfiler också följa med. Ingen licens för projektets egen kod har valts i denna fas.

## Låst paketförteckning
| Paket | Version | Licens | Källa |
| --- | --- | --- | --- |
`;

mkdirSync(join(root, 'public'), { recursive: true });
// Back up existing generated files before replacing them.
for (const path of ['CREDITS.md', 'public/THIRD_PARTY_NOTICES.txt']) {
  const file = join(root, path);
  if (existsSync(file)) {
    const backup = join(root, '.credits-backups');
    mkdirSync(backup, { recursive: true });
    copyFileSync(file, join(backup, `${path.replaceAll('/', '_')}.${Date.now()}`));
  }
}
const manualSections = previousCredits.match(/## Fas[\s\S]*?(?=## Programbibliotek)/)?.[0] ?? '';
const preservedIntro = manualSections ? intro.replace('## Programbibliotek\n', `${manualSections}## Programbibliotek\n`) : intro;
writeFileSync(join(root, 'CREDITS.md'), preservedIntro + rows.join('\n') + '\n');
writeFileSync(join(root, 'public/THIRD_PARTY_NOTICES.txt'), 'Licenses and notices for installed third-party packages.\n' + notices.join('\n'));
console.log(`Krediterade ${rows.length} paket; bevarade ${notices.length} licens-/notice-filer.`);
