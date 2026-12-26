# Källor, resurser och licenser

## Egna resurser
Speltexter, stilmallar, atlasdekorationer och kod i Fas 0 är skapade för projektet. Inga externa kartor, illustrationer, ikoner, ljud eller typsnitt har importerats. Typsnitt väljs från operativsystemets befintliga serif- och systemfonter; inga fontfiler distribueras. Kompassen och kartnätet ritas av projektets egen kod.

## Historiska data
Inga externa historiska data används i Fas 0. Natural Earth är en föreslagen framtida källa, ännu inte importerad. Faktiska dataset ska få källa, version, licens och attribution här innan de används. Se DATA_SOURCES.md.

## Fas 1b — fysisk kartgrund och verktyg
- **Natural Earth:** Tom Patterson, Nathaniel Vaughn Kelso och bidragsgivare. [Public domain-villkor](https://www.naturalearthdata.com/about/terms-of-use/), [vektorunderlag](https://github.com/nvkelso/natural-earth-vector). Fysiska 10m-lager för land, kust, floder, sjöar och geografiska regioner. Ingen politisk gräns används. Exakt revision och SHA-256 dokumenteras i hämtningsmanifestet. Frivillig attribution: Made with Natural Earth.
- **d3-delaunay 6.0.4:** [källa](https://github.com/d3/d3-delaunay), ISC. Används i kartverktyget; upphovs- och licenstext bevaras.
- **polygon-clipping 0.15.7:** [källa](https://github.com/mfogel/polygon-clipping), MIT. Används i kartverktyget; upphovs- och licenstext bevaras.
- Kartprovinser, atlasdekorationer och grafisk ram skapas av projektets egen kod. Den tillhandahållna bildens färg-/stämningsriktning används; bildfilen är ännu inte distribuerad som spelresurs.
- **148 politiska identiteter och Kalmarunionens medlemskap:** egen faktasammanställning med 223 bibliografiska/geografiska referenser i `data/historical-sources.json`. Underlag och länkar finns i `tools/sources/historical-*.json`, `tools/sources/reconstruction-*.json` och de regionala rapporterna. Institutionernas artiklar används som faktabelägg; deras texter, bilder och geometrier har inte importerats eller licensierats om. Identitetssäkerhet är skild från den låga säkerheten för alla egna historiska gränsskisser. De äldre forskningsposternas null-geometri bevaras som tidigare arbetsläge.
- **Egen rekonstruktion:** efter beställarens godkännande 14 oktober 2026 har projektet ritat egna ungefärliga lon/lat-regioner. Fakta från bland annat arkiv, stadsförvaltningar, museer, UNESCO, TDV, Iranica och publicerade forskningsutgåvor ligger till grund för originala sammanfattningar och skisser; ingen färdig polygon eller atlasbild kopieras. Alla använda referenser har utgivare och direkt URL i källkatalogen. Modern artikeltext är inte en fritt licensierad spelresurs bara för att fakta kan användas.
- **Grov miljömodell:** `data/geography-model.json` använder Natural Earths public domain-lager för berg/öken samt egna uttryckliga spelklasser. NOAA:s [klimatöversikt](https://www.noaa.gov/jetstream/global/climate-zones) och NASA:s [boreala bakgrund](https://science.nasa.gov/earth/earth-observatory/the-migrating-boreal-forest/) används enbart för allmänna fakta, inte importerade klimat- eller skogspolygoner. Sund, landningsplatser och markörkoordinater är egna märkta uppskattningar; de är inga uppmätta hamnar eller militära rörelseregler.
- **Spelflaggor:** egen kodgenerering av band, kors och kvartérade färgfält. Egen färgpalett; inte verifierade historiska flaggor eller kopierade vapenbilder.

## Fas 1a — granskade referenser, inga importerade speldata
Denna manuella sektion ska bevaras vid framtida uppdatering av den genererade paketförteckningen.

- **Visuell referens:** saecula.png, tillhandahållen av beställaren som en lokal fil. Upphov/licens är inte angivna. Använd enbart som underlag för designmotivering; bilden distribueras inte i spelet eller projektet.
- **Källutredning:** [rapporten](docs/HISTORICAL_SOURCES_1444.md) länkar till Natural Earth, OpenHistoricalMap, Historical Basemaps, HistoGIS, University of Texas Libraries, Wikidata, AtlasPI, CShapes, Euratlas, GeaCron, David Rumsey Map Collection och historiska faktakällor från Danmarkshistorien/Lex. Rapporten dokumenterar deras olika rättigheter och användbarhet. Ingen geometri, skannad atlasbild eller källtext har importerats till spelbygget.
- Inget generellt distributionsgodkännande ges åt utredningens kandidater. Varje faktiskt använt dataset eller kartobjekt ska få egen post med exakt version, licens, upphov, länk och attribution innan import.

## Fas 2 — härskare och originalmodell
- **53 personer och 88 styresposter:** egen kort faktasammanställning från 95 bibliografiska referenser i `data/rulers.json`, med exakt utgivare, direkt URL och `facts-only-reference` per post. Regionala råfiler och granskningsrapporter är `tools/sources/rulers-west.json`, `rulers-central.json`, `rulers-east.json` samt `docs/RULERS_*.md`. Belägg kommer bland annat från kungliga/kommunala arkiv, Habsburger.net/Schloss Schönbrunn, Lex/Danmarkshistorien, Treccani, Deutsche Biographie, TDV, Iranica, BnF och publicerade forskningsutgåvor. Deras artikeltext, porträtt och illustrationer distribueras inte.
- **Ekonomi och balans:** projektets egna godkända spelmodeller i `data/balance.json`. Förmåga 3/3/3, utveckling, priser, befolkning, dödsrisk och statskraft är inte hämtade från ett kommersiellt spel eller historisk statistik. Formler redovisas i `docs/PHASE2_MODEL.md`.
- Gzip, Web Crypto och IndexedDB använder webbläsarens inbyggda stöd. Inga nya externa programbibliotek eller visuella resurser har införts i Fas 2.

## Fas 3 — militär originalmodell
Enhetstypernas värden, militära spelbefäl, strids-/belägringsregler, övningsstyrkor och anslag är skapade för projektet enligt godkända A-val. Källa/modell finns i `data/military.json` och `docs/PHASE3_MODEL.md`; inga kommersiella speldata eller obelagda historiska styrkeförteckningar används. Armé-, fartygs- och fortmarkörer är egen vektorkod. Havsdelarnas färdnoder använder det tidigare krediterade fysiska Natural Earth-underlaget utan nya externa geometrier. Inga nya programbibliotek, bilder, fonter eller ljud har införts.

## Programbibliotek
Tabellen nedan kommer från den låsta installationen i package-lock.json och inkluderar indirekta samt plattformsspecifika valfria paket. Spelbiblioteken är PixiJS, React, React DOM, Zustand och zod. Övriga paket är utvecklingsverktyg eller deras beroenden.

MIT och ISC kräver att ursprungliga rättighets- och licenstexter bevaras. BSD-3-Clause kräver även att villkoren och ansvarsfriskrivningen följer med. Apache-2.0 kräver licenstext och tillämpliga notices; ändringar ska markeras. MPL-2.0 gäller byggverktyget lightningcss och dess plattformsvarianter; dess källfiler har inte ändrats. [Originalkälla](https://github.com/parcel-bundler/lightningcss).

Fullständiga licens- och notice-texter för installerade paket finns i public/THIRD_PARTY_NOTICES.txt, som följer med i det byggda spelet. Plattformspaket som inte installerats redovisas i tabellen men distribueras inte i spelet. Vid framtida distribution av verktyg eller andra plattformspaket ska deras licensfiler också följa med. Projektets egen kod delas under MIT-licensen i LICENSE.

## Låst paketförteckning
| Paket | Version | Licens | Källa |
| --- | --- | --- | --- |
| @esbuild/aix-ppc64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/aix-ppc64) |
| @esbuild/android-arm | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/android-arm) |
| @esbuild/android-arm64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/android-arm64) |
| @esbuild/android-x64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/android-x64) |
| @esbuild/darwin-arm64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/darwin-arm64) |
| @esbuild/darwin-x64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/darwin-x64) |
| @esbuild/freebsd-arm64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/freebsd-arm64) |
| @esbuild/freebsd-x64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/freebsd-x64) |
| @esbuild/linux-arm | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/linux-arm) |
| @esbuild/linux-arm64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/linux-arm64) |
| @esbuild/linux-ia32 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/linux-ia32) |
| @esbuild/linux-loong64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/linux-loong64) |
| @esbuild/linux-mips64el | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/linux-mips64el) |
| @esbuild/linux-ppc64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/linux-ppc64) |
| @esbuild/linux-riscv64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/linux-riscv64) |
| @esbuild/linux-s390x | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/linux-s390x) |
| @esbuild/linux-x64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/linux-x64) |
| @esbuild/netbsd-arm64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/netbsd-arm64) |
| @esbuild/netbsd-x64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/netbsd-x64) |
| @esbuild/openbsd-arm64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/openbsd-arm64) |
| @esbuild/openbsd-x64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/openbsd-x64) |
| @esbuild/openharmony-arm64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/openharmony-arm64) |
| @esbuild/sunos-x64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/sunos-x64) |
| @esbuild/win32-arm64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/win32-arm64) |
| @esbuild/win32-ia32 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/win32-ia32) |
| @esbuild/win32-x64 | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/@esbuild/win32-x64) |
| @jridgewell/resolve-uri | 3.1.2 | MIT | [npm](https://www.npmjs.com/package/@jridgewell/resolve-uri) |
| @jridgewell/sourcemap-codec | 1.6.0 | MIT | [npm](https://www.npmjs.com/package/@jridgewell/sourcemap-codec) |
| @jridgewell/trace-mapping | 0.3.31 | MIT | [npm](https://www.npmjs.com/package/@jridgewell/trace-mapping) |
| @oxc-project/types | 0.153.0 | MIT | [npm](https://www.npmjs.com/package/@oxc-project/types) |
| @pixi/colord | 2.9.6 | MIT | [npm](https://www.npmjs.com/package/@pixi/colord) |
| @playwright/test | 1.64.0 | Apache-2.0 | [npm](https://www.npmjs.com/package/@playwright/test) |
| @rolldown/binding-android-arm-eabi | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-android-arm-eabi) |
| @rolldown/binding-android-arm64 | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-android-arm64) |
| @rolldown/binding-darwin-arm64 | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-darwin-arm64) |
| @rolldown/binding-darwin-x64 | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-darwin-x64) |
| @rolldown/binding-freebsd-x64 | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-freebsd-x64) |
| @rolldown/binding-linux-arm-gnueabihf | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-linux-arm-gnueabihf) |
| @rolldown/binding-linux-arm64-gnu | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-linux-arm64-gnu) |
| @rolldown/binding-linux-arm64-musl | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-linux-arm64-musl) |
| @rolldown/binding-linux-ppc64-gnu | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-linux-ppc64-gnu) |
| @rolldown/binding-linux-s390x-gnu | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-linux-s390x-gnu) |
| @rolldown/binding-linux-x64-gnu | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-linux-x64-gnu) |
| @rolldown/binding-linux-x64-musl | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-linux-x64-musl) |
| @rolldown/binding-openharmony-arm64 | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-openharmony-arm64) |
| @rolldown/binding-win32-arm64-msvc | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-win32-arm64-msvc) |
| @rolldown/binding-win32-x64-msvc | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/@rolldown/binding-win32-x64-msvc) |
| @rolldown/pluginutils | 1.0.1 | MIT | [npm](https://www.npmjs.com/package/@rolldown/pluginutils) |
| @types/chai | 5.2.3 | MIT | [npm](https://www.npmjs.com/package/@types/chai) |
| @types/d3-delaunay | 6.0.4 | MIT | [npm](https://www.npmjs.com/package/@types/d3-delaunay) |
| @types/deep-eql | 4.0.2 | MIT | [npm](https://www.npmjs.com/package/@types/deep-eql) |
| @types/earcut | 3.0.0 | MIT | [npm](https://www.npmjs.com/package/@types/earcut) |
| @types/estree | 1.0.9 | MIT | [npm](https://www.npmjs.com/package/@types/estree) |
| @types/node | 24.19.2 | MIT | [npm](https://www.npmjs.com/package/@types/node) |
| @types/react | 19.3.0 | MIT | [npm](https://www.npmjs.com/package/@types/react) |
| @types/react-dom | 19.3.0 | MIT | [npm](https://www.npmjs.com/package/@types/react-dom) |
| @typescript/typescript-aix-ppc64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-aix-ppc64) |
| @typescript/typescript-darwin-arm64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-darwin-arm64) |
| @typescript/typescript-darwin-x64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-darwin-x64) |
| @typescript/typescript-freebsd-arm64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-freebsd-arm64) |
| @typescript/typescript-freebsd-x64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-freebsd-x64) |
| @typescript/typescript-linux-arm | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-linux-arm) |
| @typescript/typescript-linux-arm64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-linux-arm64) |
| @typescript/typescript-linux-loong64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-linux-loong64) |
| @typescript/typescript-linux-mips64el | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-linux-mips64el) |
| @typescript/typescript-linux-ppc64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-linux-ppc64) |
| @typescript/typescript-linux-riscv64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-linux-riscv64) |
| @typescript/typescript-linux-s390x | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-linux-s390x) |
| @typescript/typescript-linux-x64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-linux-x64) |
| @typescript/typescript-netbsd-arm64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-netbsd-arm64) |
| @typescript/typescript-netbsd-x64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-netbsd-x64) |
| @typescript/typescript-openbsd-arm64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-openbsd-arm64) |
| @typescript/typescript-openbsd-x64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-openbsd-x64) |
| @typescript/typescript-sunos-x64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-sunos-x64) |
| @typescript/typescript-win32-arm64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-win32-arm64) |
| @typescript/typescript-win32-x64 | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/@typescript/typescript-win32-x64) |
| @vitejs/plugin-react | 6.1.2 | MIT | [npm](https://www.npmjs.com/package/@vitejs/plugin-react) |
| @vitest/mocker | 5.0.4 | MIT | [npm](https://www.npmjs.com/package/@vitest/mocker) |
| @vitest/spy | 5.0.4 | MIT | [npm](https://www.npmjs.com/package/@vitest/spy) |
| @webgpu/types | 0.1.74 | BSD-3-Clause | [npm](https://www.npmjs.com/package/@webgpu/types) |
| @xmldom/xmldom | 0.8.15 | MIT | [npm](https://www.npmjs.com/package/@xmldom/xmldom) |
| assertion-error | 2.0.1 | MIT | [npm](https://www.npmjs.com/package/assertion-error) |
| chai | 6.3.0 | MIT | [npm](https://www.npmjs.com/package/chai) |
| csstype | 3.2.3 | MIT | [npm](https://www.npmjs.com/package/csstype) |
| d3-delaunay | 6.0.4 | ISC | [npm](https://www.npmjs.com/package/d3-delaunay) |
| delaunator | 5.1.0 | ISC | [npm](https://www.npmjs.com/package/delaunator) |
| detect-libc | 2.1.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/detect-libc) |
| earcut | 3.2.4 | ISC | [npm](https://www.npmjs.com/package/earcut) |
| es-module-lexer | 2.3.2 | MIT | [npm](https://www.npmjs.com/package/es-module-lexer) |
| esbuild | 0.28.2 | MIT | [npm](https://www.npmjs.com/package/esbuild) |
| estree-walker | 3.0.3 | MIT | [npm](https://www.npmjs.com/package/estree-walker) |
| eventemitter3 | 5.0.4 | MIT | [npm](https://www.npmjs.com/package/eventemitter3) |
| expect-type | 1.4.0 | Apache-2.0 | [npm](https://www.npmjs.com/package/expect-type) |
| fdir | 6.5.0 | MIT | [npm](https://www.npmjs.com/package/fdir) |
| fsevents | 2.3.3 | MIT | [npm](https://www.npmjs.com/package/fsevents) |
| gifuct-js | 2.1.2 | MIT | [npm](https://www.npmjs.com/package/gifuct-js) |
| ismobilejs | 1.1.1 | MIT | [npm](https://www.npmjs.com/package/ismobilejs) |
| js-binary-schema-parser | 2.0.3 | MIT | [npm](https://www.npmjs.com/package/js-binary-schema-parser) |
| lightningcss | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss) |
| lightningcss-android-arm64 | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss-android-arm64) |
| lightningcss-darwin-arm64 | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss-darwin-arm64) |
| lightningcss-darwin-x64 | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss-darwin-x64) |
| lightningcss-freebsd-x64 | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss-freebsd-x64) |
| lightningcss-linux-arm-gnueabihf | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss-linux-arm-gnueabihf) |
| lightningcss-linux-arm64-gnu | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss-linux-arm64-gnu) |
| lightningcss-linux-arm64-musl | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss-linux-arm64-musl) |
| lightningcss-linux-x64-gnu | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss-linux-x64-gnu) |
| lightningcss-linux-x64-musl | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss-linux-x64-musl) |
| lightningcss-win32-arm64-msvc | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss-win32-arm64-msvc) |
| lightningcss-win32-x64-msvc | 1.33.0 | MPL-2.0 | [npm](https://www.npmjs.com/package/lightningcss-win32-x64-msvc) |
| magic-string | 1.4.3 | MIT | [npm](https://www.npmjs.com/package/magic-string) |
| nanoid | 3.3.20 | MIT | [npm](https://www.npmjs.com/package/nanoid) |
| obug | 3.0.0 | MIT | [npm](https://www.npmjs.com/package/obug) |
| parse-svg-path | 0.2.0 | MIT | [npm](https://www.npmjs.com/package/parse-svg-path) |
| picocolors | 1.1.1 | ISC | [npm](https://www.npmjs.com/package/picocolors) |
| picomatch | 4.0.7 | MIT | [npm](https://www.npmjs.com/package/picomatch) |
| pixi.js | 8.22.0 | MIT | [npm](https://www.npmjs.com/package/pixi.js) |
| playwright | 1.64.0 | Apache-2.0 | [npm](https://www.npmjs.com/package/playwright) |
| playwright-core | 1.64.0 | Apache-2.0 | [npm](https://www.npmjs.com/package/playwright-core) |
| polygon-clipping | 0.15.7 | MIT | [npm](https://www.npmjs.com/package/polygon-clipping) |
| postcss | 8.5.30 | MIT | [npm](https://www.npmjs.com/package/postcss) |
| react | 19.3.0 | MIT | [npm](https://www.npmjs.com/package/react) |
| react-dom | 19.3.0 | MIT | [npm](https://www.npmjs.com/package/react-dom) |
| robust-predicates | 3.0.3 | Unlicense | [npm](https://www.npmjs.com/package/robust-predicates) |
| rolldown | 1.2.13 | MIT | [npm](https://www.npmjs.com/package/rolldown) |
| scheduler | 0.28.0 | MIT | [npm](https://www.npmjs.com/package/scheduler) |
| source-map-js | 1.2.2 | BSD-3-Clause | [npm](https://www.npmjs.com/package/source-map-js) |
| splaytree | 3.2.3 | MIT | [npm](https://www.npmjs.com/package/splaytree) |
| std-env | 4.3.0 | MIT | [npm](https://www.npmjs.com/package/std-env) |
| tiny-lru | 11.4.7 | BSD-3-Clause | [npm](https://www.npmjs.com/package/tiny-lru) |
| tinybench | 6.2.2 | MIT | [npm](https://www.npmjs.com/package/tinybench) |
| tinyexec | 1.3.1 | MIT | [npm](https://www.npmjs.com/package/tinyexec) |
| tinyglobby | 0.2.17 | MIT | [npm](https://www.npmjs.com/package/tinyglobby) |
| tsx | 4.23.15 | MIT | [npm](https://www.npmjs.com/package/tsx) |
| typescript | 7.0.2 | Apache-2.0 | [npm](https://www.npmjs.com/package/typescript) |
| undici-types | 7.24.6 | MIT | [npm](https://www.npmjs.com/package/undici-types) |
| vite | 8.3.4 | MIT | [npm](https://www.npmjs.com/package/vite) |
| vitest | 5.0.4 | MIT | [npm](https://www.npmjs.com/package/vitest) |
| why-is-node-running | 3.2.1 | MIT | [npm](https://www.npmjs.com/package/why-is-node-running) |
| zod | 4.6.7 | MIT | [npm](https://www.npmjs.com/package/zod) |
| zustand | 5.0.15 | MIT | [npm](https://www.npmjs.com/package/zustand) |

## Fas 4

Diplomati-, krigs-, freds- och hotregler samt paneler/kartfärger är egna originalarbeten. Inga nya externa programbibliotek eller bild-/ljud-/fontresurser tillkom. Balansval och historiska begränsningar redovisas i docs/PHASE4_MODEL.md och DATA_SOURCES.md.

## Fas 5

Nyttomodell, normalbalans, eget register-/krönike-UI och SVG-symboler är originalarbete. Originalreferensbilden distribueras fortsatt inte. Inga nya externa paket, fonter, bilder eller ljud tillkom; tidigare käll-/licensavsnitt gäller oförändrat. Modell och begränsningar: docs/PHASE5_MODEL.md.

## Fas 6 — egna system och faktareferenser

Rådslagets symboler/stilmallar, teknik-/traditionskatalog, nationella spelprofiler och all ny kod/text är originalarbete för projektet. Inga bilder, fontfiler, ljud eller nya paket har importerats. Bildreferensen från beställaren förblir en stämningsreferens och distribueras inte.

Svenska kyrkan, Heliga stolen, Procuratoria di San Marco och Patriarcato di Venezia används endast som faktareferenser för tre institutionella anknytningar. Exakta länkar och avgränsningar finns i data/identity.json och docs/PHASE6_HISTORICAL_REVIEW.md. Isof och KB/manuscripta är kompletterande språk-/platsbakgrund, utan provinstilldelning. Kort egen faktaparafras används; inga texter, bilder, faksimil eller katalogdataset återpubliceras. Detta är inte ett påstående om fri licens för källornas fulla resurser.

## Fas 7 — originalhändelser och historiska faktareferenser

De 64 händelsernas svenska/engelska prosa, handlingsalternativ, modeller, CSS, SVG-diagram och nya paneler är originalarbete. Inga nya paket, bilder, fonter eller ljud har importerats. Beställarens referensbild används fortsatt som visuell riktning och distribueras inte.

Faktareferenser för historiska ankare: Library of Congress, Westminster Abbey, Robben Island Museum, Marinha Portuguesa, UNESCO Memory of the World, Nationaal Archief, Royal Museums Greenwich/Cambridge University Library och National Railway Museum. Exakta länkar och avgränsningar finns i data/events.json. Endast korta egna faktaparafraser och referenser används; källornas text, bild, originalhandlingar och dataset återpubliceras inte och utges inte för att ha fri återanvändningslicens. Modellens val och alternativa utfall är projektets egna, inte påståenden från källorna.

## Fas 8 — egna bild- och ljudresurser

- `public/art/saecula-harbor-dawn.png`: originalillustration framtagen för Saecula med det inbyggda bildgenereringsverktyget den 18 oktober 2026, efter beställarens uttryckliga val. Slutlig prompt och arbetsmetod finns i `docs/assets/PHASE8_ART.md`. Bilden visar påhittad geografi; den är inte historisk källdata. Beställarens referensbild distribueras inte.
- `public/audio/map-room.wav`, `paper-click.wav`, `council-bell.wav`: egna syntetiserade originaltoner, utan samplingar eller tredjepartsinspelningar. Reproducerbar källa: `tools/generate-audio.py`. Projektets bidrag till dessa tre ljud och deras generator överlåts till allmänningen genom **CC0 1.0 Universal**: https://creativecommons.org/publicdomain/zero/1.0/ . I den mån det är möjligt enligt lag avstår bidragsgivaren från upphovsrätt och närstående rättigheter till dessa ljud. Ingen attribution krävs. Atmosfären är nyskriven spelmusik, inte ett påstående om historiska instrument eller kompositioner.
- Guide, menybehandling, kompass, knappar och diagram använder egen HTML/CSS/SVG och befintliga systemtypsnitt. Inga externa fonter, ikoner eller nätverksbaserade spelresurser har tillkommit.

## Fristående spelardemo före 10D

Demopaketet för macOS Tahoe och senare utgår från den officiella Node.js-körmiljön 24.19.0 (darwin-arm64 och darwin-x64), hämtad från https://nodejs.org/dist/v24.19.0/node-v24.19.0-darwin-arm64.tar.gz. Arkivets SHA-256 är 8294b7aa9b03997481c06babf1e8b270c859358f27da57a11509afe537ac381d, kontrollerad mot samma utgivares SHASUMS256.txt. Hela originalets LICENSE, inklusive tredjepartsnotiser, följer med i runtime/NODE-LICENSE.txt. Node.js används endast för att servera de byggda lokala spelfilerna; inga paket installeras och inga nya serverberoende spelregler införs. Version, källa och arkivkontroll finns också i demots RELEASE.json. Node.js ingår inte i webbsidans klientpaket.

Introduktionsprosa, startfiler, lokal filserver och spelarprovsblad är egna tillägg. Inga nya historiska data, illustrationer, ljud eller typsnitt har införts. Befintliga käll- och licensbegränsningar ovan gäller även testdemot.

Intel-arkivet kommer från https://nodejs.org/dist/v24.19.0/node-v24.19.0-darwin-x64.tar.gz med SHA-256 d1b5e999db158c62fe8f7267a4476b035d8bd93b1a605bac24a3f0dd166e3316. Även detta är kontrollerat mot utgivarens SHASUMS256.txt; dess fulla LICENSE följer med runtime/darwin-x64/LICENSE. Startappen och ikonen är egna AppKit/Swift-tillägg. Universalstartaren har lägsta systemmål macOS 26.0. I demo 1.1 sammanfogas de två officiella binärernas arkitekturer till Contents/Helpers/saecula-node med lipo och signeras med beställarens Developer ID, hardened runtime och säker tidsstämpel. Körmiljön startas med --jitless och behöver därför inga JIT-undantag. JavaScript-/Node-källkoden är oförändrad; Mach-O-paketering och signatur är ändrade. Startappen signeras efter hjälpprogrammet. Notariseringsstatus dokumenteras separat i demorapporten. Den äldre demo 1 har endast ad hoc-signatur och ska inte användas för extern leverans.

## Fas 1 i Claude-planen: stilprov för kartan

- Höjd- och djupdata: Terrarium-höjdrutor från AWS Open Data, https://registry.opendata.aws/terrain-tiles/ (zoomnivå 5 och 6). Rutorna bygger bland annat på SRTM, GMTED2010, ETOPO1 och nationella höjdmodeller, med de källhänvisningar som anges på https://github.com/tilezen/joerd/blob/master/docs/attribution.md. Används för terrängskuggning och havsdjup i stilproven och ska anges i spelets eftertexter om de följer med i en leverans.
- Provinsgränser: Natural Earth `ne_10m_admin_1_states_provinces`, public domain, https://www.naturalearthdata.com/. Moderna förvaltningsgränser används enbart som form för provinser; ägarfördelningen 1444 är projektets egen bedömning.
- Ingen av filerna versionshanteras. De hämtas med `node tools/styleprov/fetch-sources.mjs`.

## Fas 6 i Claude-planen: riksvapen från Wikimedia Commons

Historiska vapen för 19 riken i `public/art/heraldry/`, hämtade 25 oktober 2026 med beställarens godkännande. Filerna är oförändrade i bildinnehåll; bara metadata, kommentarer och inbäddade redigeringsdata har tagits bort. Vapen under CC BY-SA får användas med angivande av upphovsperson och licens; bearbetade versioner av just dessa bilder ska ha samma licens. Spelets kod omfattas inte. Källa och licens finns också i `data/heraldry.json` och visas i spelets medverkandelista.

| Rike | Fil på Wikimedia Commons | Upphovsperson | Licens |
| --- | --- | --- | --- |
| aragon | [Royal arms of Aragon.svg](https://commons.wikimedia.org/wiki/File:Royal_arms_of_Aragon.svg) | Heralder | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| austria | [Austria coat of arms official.svg](https://commons.wikimedia.org/wiki/File:Austria_coat_of_arms_official.svg) | Gryffindor och W!B: efter Österrikes försvarsministerium | Public domain |
| burgundy | [Philip the Good Arms.svg](https://commons.wikimedia.org/wiki/File:Philip_the_Good_Arms.svg) | Ipankonin | [CC BY-SA 3.0](http://creativecommons.org/licenses/by-sa/3.0/) |
| byzantium | [Palaiologos-Dynasty-Eagle.svg](https://commons.wikimedia.org/wiki/File:Palaiologos-Dynasty-Eagle.svg) | Graphic created by en:User:Dragases | Public domain |
| castile | [Royal Coat of Arms of the Crown of Castile (1284-1390).svg](https://commons.wikimedia.org/wiki/File:Royal_Coat_of_Arms_of_the_Crown_of_Castile_(1284-1390).svg) | Heralder | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| denmark | [National coat of arms of Denmark.svg](https://commons.wikimedia.org/wiki/File:National_coat_of_arms_of_Denmark.svg) | se filsidan | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| england | [Royal Arms of England (1399-1603).svg](https://commons.wikimedia.org/wiki/File:Royal_Arms_of_England_(1399-1603).svg) | se filsidan | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| france | [Blason France moderne.svg](https://commons.wikimedia.org/wiki/File:Blason_France_moderne.svg) | se filsidan | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| hungary | [Coa Hungary Country History Vladislaus I (1440–1444).svg](https://commons.wikimedia.org/wiki/File:Coa_Hungary_Country_History_Vladislaus_I_(1440%E2%80%931444).svg) | Madboy74 | Public domain |
| lithuania | [Grunwald Pogoń czerwona.svg](https://commons.wikimedia.org/wiki/File:Grunwald_Pogo%C5%84_czerwona.svg) | originally Alex K | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| mamluks | [Coat of arms of the Mamluk Sultan of Egypt.svg](https://commons.wikimedia.org/wiki/File:Coat_of_arms_of_the_Mamluk_Sultan_of_Egypt.svg) | Samhanin | [CC0](http://creativecommons.org/publicdomain/zero/1.0/deed.en) |
| milan | [Coat of arms of the House of Visconti (1395).svg](https://commons.wikimedia.org/wiki/File:Coat_of_arms_of_the_House_of_Visconti_(1395).svg) | F l a n k e r | Public domain |
| norway | [Coat of arms of Norway.svg](https://commons.wikimedia.org/wiki/File:Coat_of_arms_of_Norway.svg) | Emblazonment by Sverre Morken (1992), redrawn by Jonas Madsen Rogne (2023) on behalf of the Norwegian Government Design Programme. | Public domain |
| novgorod | [Coat of arms of the Novgorod Republic (c. 1385).svg](https://commons.wikimedia.org/wiki/File:Coat_of_arms_of_the_Novgorod_Republic_(c._1385).svg) | Samhanin | [CC0](http://creativecommons.org/publicdomain/zero/1.0/deed.en) |
| poland | [Banner of the Kingdom of Poland (Przemysł II).svg](https://commons.wikimedia.org/wiki/File:Banner_of_the_Kingdom_of_Poland_(Przemys%C5%82_II).svg) | TRAJAN 117 | Public domain |
| portugal | [CoA of Portugal (1385-1485) uncrowned shield.svg](https://commons.wikimedia.org/wiki/File:CoA_of_Portugal_(1385-1485)_uncrowned_shield.svg) | Katepanomegas | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| sweden | [Sweden greater arms three crowns.svg](https://commons.wikimedia.org/wiki/File:Sweden_greater_arms_three_crowns.svg) | user:arcjgh | [CC BY-SA 3.0](http://creativecommons.org/licenses/by-sa/3.0/) |
| teutonic-order | [Insignia Germany Order Teutonic.svg](https://commons.wikimedia.org/wiki/File:Insignia_Germany_Order_Teutonic.svg) | se filsidan | Public domain |
| venice | [Lion of Saint Mark (Venice).svg](https://commons.wikimedia.org/wiki/File:Lion_of_Saint_Mark_(Venice).svg) | se filsidan | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |

## Musik: barockstycken från Suno (25 oktober 2026)

`public/audio/music-meny.m4a`, `music-fred.m4a` och `music-krig.m4a` är instrumentala stycken skapade av beställaren i Suno (modell v6-mini, gratisplan) efter projektets stilbeskrivningar. Ursprungsfilerna är omkodade till AAC med jämnad ljudnivå och mjuk in- och uttoning för att loopa. Styckena följer inte med i den öppna koden. Gratisplanen tillåter inte kommersiell användning; vid försäljning av spelet behöver styckena skapas eller licensieras under en betald Suno-plan.

## Version 0.5: porträtt och ljud

Porträtten av härskarna ritas av spelet självt i `src/ui/Portrait.tsx`. De är fria tolkningar och bygger inte på samtida bilder.

`march`, `battle`, `victory`, `defeat`, `war`, `accession`, `heir`, `peace`, `year` och `build` (`public/audio/*.wav`) är uträknade i kod av `tools/make-sounds.mjs`, utan inspelningar eller samplingar. De är originalarbete för projektet och får användas fritt (CC0). Inga nya paket, typsnitt eller bilder har importerats.
