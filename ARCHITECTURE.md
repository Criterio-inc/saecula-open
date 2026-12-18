# Arkitektur

## Godkänd grund: alternativ A
Ett lokalt Vite-projekt använder React för paneler, Zustand för gränssnittstillstånd och PixiJS/WebGL för kartan. En modulbaserad Web Worker kör från första fasen. Simuleringskärnan känner inte till webbläsarens DOM, React, PixiJS eller Zustand.

```mermaid
flowchart LR
  Data[JSON + zod] --> Core[Ren simuleringskärna]
  UI[React + Zustand] -->|Validerade kommandon| Client[Worker-klient]
  Client --> Worker[Web Worker-adapter]
  Worker --> Core
  Core -->|Snapshot eller fel| Worker
  Worker --> Client
  Client --> UI
  UI --> Render[PixiJS-karta]
```

## Ansvar och mappar
| Plats | Ansvar |
| --- | --- |
| `data/` | Konfiguration och senare moddbara speldata; språktabeller i `locales/`. |
| `src/data/` | Scheman och inläsning; felaktig data stoppas vid gränsen. |
| `src/sim/` | Ren kärna, kommandoprotokoll och seedad slump. |
| `src/sim/systems/` | Ekonomi i Fas 2; senare military, war, diplomacy, politics, religion, culture, tech och events. |
| `src/worker/` | Webbläsaradaptern och klienten med begärans-ID, tidsgräns och felhantering. |
| `src/render/` | PixiJS-scenen, senare kartlägen och markörer. |
| `src/ui/` | Komponenter, språkåtkomst och Zustand-tillstånd; inga spelregler. |
| `src/ai/` | Nyttobaserade beslut genom samma kommandon som spelaren; strategi, taktik, förslag och validering. |
| `src/save/` | Versionsmärkt gzip-JSON, checksumma, IndexedDB och filhantering; inga spelregler. |
| `tools/` | Datavalidering; senare kartgenerering och körning utan rendering. |
| `tests/` | Kärnans tester och verklig webbläsarkontroll av renderare/worker. |

## Meddelanden i Fas 0
`initialize` tar en validerad konfiguration och returnerar en snapshot: fas, startdatum, seed och noll länder/provinser. `inspect` returnerar samma snapshot utan att ändra den. Varje svar har samma ID som begäran. Felaktiga kommandon får ett strukturerat fel. En tidsgräns gör att ett uteblivet workersvar inte lämnar gränssnittet väntande för alltid. Avslutad klient avvisar väntande begäranden och terminerar workern.

Detta är ett transport- och livscykelskelett. Det simulerar inte tid, länder eller ekonomi. UI väljer aldrig utfall och workern använder aldrig bildfrekvens som klocka.

## Determinism
En explicit, serialiserbar 32-bitars slumpgenerator lever i kärnan. Seed och internt slumptillstånd ska ingå i framtida sparfiler. Samma startdata, version, seed och ordnade kommandon ska ge samma utfall. Fas 0 verifierar slumpsekvenser och initiering; full spel- och sparfilsdeterminism verifieras först när systemen finns.

## Kontrakt planerade i Fas 0
- Dagliga explicita tick; månads- och årsarbete utifrån spelkalendern. Ordningen mellan system ska dokumenteras innan den implementeras.
- Kärnan äger världen. Kommandon ändrar den; snapshots och rapporter förs vidare till rendering/UI.
- Provinser och länder ska refereras med stabila ID. Framtida befolkningsgrupper ska kunna läggas i separata data som refererar provins-ID.
- Alla historiska länder och provinsägare får `source` och `confidence` enligt godkänd Fas 1a-utredning. Inga ägare finns i Fas 0.
- Moddar läggs ovanpå grunddata och valideras innan start. Sparfiler får explicit version. Exakt sammanslagning, komprimering och migreringsregler är öppna beslut.

## Lokal drift och resurser
Bygget innehåller alla kodberoenden. Inga CDN-anrop, externa fonter eller nätverksbaserade spelresurser. `npm run dev` och `npm run preview` serverar statiska filer lokalt; de är utvecklingsverktyg, ingen spelserver. Efter installation behövs inte internet för att starta eller spela. Direkt öppning med `file://` stöds inte eftersom modulbaserade workers kräver en lokal HTTP-adress. Service worker för installation/offline-cache är inte införd i Fas 0.

## Teknisk referens
Worker-bundlingen följer [Vites officiella dokumentation](https://vite.dev/guide/features.html#web-workers). Renderaren följer [PixiJS Application](https://pixijs.com/8.x/guides/components/application) och [WebGL-renderare](https://pixijs.com/8.x/guides/components/renderers). Versionerna låses i `package-lock.json`.

## Kartgrund under Fas 1b
Fysisk källhämtning, lokal generering, historisk faktakatalog och spelkärna har separata ansvar. `tools/fetch-natural-earth.mjs` registrerar revision/kontrollsumma. `tools/compile-country-catalog.mjs` normaliserar tre regionala källgranskningar och egna rekonstruktionsskisser. `tools/generate-map.ts` klipper dessa skisser mot fysisk geografi och skapar Voronoi-celler och tre Lloyd-omgångar inom de återstående regionmaskerna. Gemensamma geometrioperationer och polygonindex i `src/sim` är rena och har inga DOM-beroenden.

Högre uttrycklig prioritet går före lägre. Olösta reserver har ingen ägare. Överlapp mellan olika ägare med lika prioritet skapar också en dokumenterad olöst zon, i stället för ett godtyckligt val efter filordning. Större separata landkomponenter (minst 200 km² samt varje regions största komponent) får separata celler; mindre öar grupperas med den närmaste komponenten inom samma region. Varje regionkomponent får minst en cell, resten av budgeten fördelas deterministiskt efter roten ur arean. Detta är spelindelning, inte historiskt provinsantal eller befolkningsviktning.

Fysisk källgeometri förenklas före klippning. Klippningspunkter behåller därefter flyttalsprecision för att inte skapa överlapp vid oberoende avrundning. Ett statiskt polygonindex ger kust-/gränskontakt även när två regionala tesselleringar delar en gräns med olika segmentering. Gränssegmentens geografiska motpart beräknas en gång; ägarbyte filtrerar därefter segmenten från aktuell snapshot.

Kartan har multipolygoner med hål, områdesgrannskap och separata natur-/havsmasker. Kustkontakt beräknas geometriskt; historiska hamnar och namngivna sund är en annan datagranskning. Stabilt seed ger stabila ID och samma JSON för oförändrat underlag. ID ska inte betraktas som färdiga historiska områden innan regionindelningen är fastställd.

UI hämtar kartfilen från den lokala statiska appen och zod-validerar före användning. Workern får kartdata och godkända land-ID via `initialize`. Den håller aktuella ägarreferenser och avvisar okända områden/ägare. `setOwner` är ett grundkontrakt för omedelbart uppdaterade gränser, inte krigs- eller fredsregler. UI ändrar inte själv ägarskap. Kartans färger och synliga gränslinjer läser aktuella ägarreferenser från snapshots.

Renderaren har egen kamera och kan panorera/zooma utan workersvar. Dess bildanimation är enbart rendering; den tickar aldrig spelkalendern. Tomma ekonomi-, diplomati-, religions-, kultur-, handels- och kontrollfält visas som okända och fylls inte med UI-genererade spelvärden.

Den historiska identitetskatalogen har egen säkerhetsomfattning (`identity-only`), källreferenser och separat unionspost. Tillstånd att använda ett eget uppskattat territorium lagras separat från identitetssäkerheten. Kartan bär regionens belägg, uppskattningsstatus, begränsningar och låg geometrisk säkerhet. Terräng/klimat och landningsplatser har egna provenancefält för sina grova geografiska spelmodeller.

Markerkoordinater är egna ungefärliga ortspunkter. Om en liten kustort ligger i vatten eller i en lucka i det fysiska underlaget kan visningspunkten flyttas högst 5 km till samma ägares landcell. Ingen flytt får gå från en annan eller olöst landägare. Geografiska sundslänkar ger inga rörelsekostnader eller regler. Datavalidering kontrollerar former/referenser/grannar; `audit:phase1b` granskar täckning för huvudländer, uppskattningsmärkning och uttryckligt olösta luckor. En manuellt granskad fasrapport behövs dessutom.

## Fas 2 — aktuell implementation
`WorldSession` i den rena kärnan äger kalender, statstillstånd, åtgärder och RNG. Dagordningen är datumsteg → avsluta känt förmyndarskap vid spelmodellens vuxenålder → på månadsskiftet ekonomi/arbetskraft/oro, statskraft och personvis dödsutfall → vid årsskiftet befolkningstrend. Samma persons ID delas mellan unionsländer; dödsrisken dras en gång per person. Världen fryser på 31 december under konfigurerat slutår.

Workern mäter förfluten verklig tid separat från renderaren och skickar explicita kalenderdagar med 200 ms intervall. Hastigheterna är 1/2/4/16/64 dagar per sekund. Paus fryser klockan; kommandon fortsätter behandlas. Kraftigt försenade intervall begränsas till en sekund för att undvika en stor ikappkörning. Begäranssvar använder sitt ID och periodiska snapshots ID 0. Klienten hanterar bägge och visar fel vid utebliven worker.

Pengar lagras i hela hundradelar. Kassaflödesbokföring gör varje skattkammares startreserv, intäkter, kostnader, lån och utvecklingsutgifter spårbara. Statskraft bokför intjänat, spenderat och taköverskott. UI kallar rena beräkningsfunktioner för förklaringar och skickar kommandon; det väljer inte spelutfall.

Sparformat 1 innehåller gzip-komprimerat JSON med versionsfält, världens RNG-tillstånd, SHA-256-checksumma och scenariofingeravtryck. Fingeravtrycket omfattar karta, länder, härskare, balans samt startdatum/slutår/seed. IndexedDB uppdaterar senaste och föregående sparning i en transaktion. Import har 5 MB komprimerad och 10 MB uppackad gräns. Zod och kärnans referens-/period-/bokföringskontroller avvisar fel; misslyckad import ersätter inte spelvärlden. Balanser/dataändringar kräver nytt spel; migrationskedjor och årsautosparande hör till Fas 8.

Renderarens alla textlager delar en prioriterad kollisionsbudget i skärmpixlar och utesluter kontrollområden. Province-/landsgränser använder skärmpixelbredder. Oförändrat ägarskap behåller objektidentitet i UI-lagret; ekonomiska kartvärden uppdateras vid ekonomiska ändringar och återställning, inte varje dag. React-hookordning, effektstädning, komponentnycklar, språkfält, etiketter och felmeddelanden är granskade. Tung startkod laddas i parallella dynamiska importer.

`tools/sim.ts` kör samma kärna utan DOM. Det verifierar schema och skattkammarbokföring efter körningen; inga AI-system finns i Fas 2.

## Fas 3 — militär implementation
`src/sim/systems/military` delar topologi, rena beräkningar, order, dagssystem och sparinvarianter. Validerad AtlasMap ges till kärnsessionen och en statisk topologi återanvänds per karta. Färdnoder för hav refererar zon, fysisk vattenkomponent och separat befintlig polygon; geometrier över 1 km² tas med. Kust-/havskontakt använder befintligt polygonindex. Landgrafens sund identifieras separat.

Dagordningen är datum → militär rekrytering/rörelse, strid, blockad, försörjning, belägring och återhämtning → förmyndarskap → månadens ekonomi/arbetskraft/oro/kraft/personutfall → årets befolkning. Slumptillstånd skrivs även efter militära dagsteg och befälsorder. En pågående rekrytering, rörelsekant, reträtt, strid, belägring och transportrelation ingår i världen, inte i renderaren.

Armé-/flott-/fästningsunderhåll ingår i samma månadsbokföring som övrig ekonomi. Kostnader för rekrytering/påfyllning, fort och befäl samt övningsanslag har egna poster. Militära underhåll summeras en gång för alla länder per månad; statskraftens territoriella tillhörighetskontroll gör ingen onödig full ekonomiomräkning. Kassaflödesidentiteten är kvar.

Snapshot 3 inkluderar världen och statisk navigationsmetadata vid initiering. Kartan uppdaterar sina separata styrke-/fort-/ordervägs-lager från snapshots. Kamera, zoom och val hör till presentationen. Militära markörer kan väljas och listval fokuserar kartan. Provinsfärg i militärläget läser aktuell kontroll; politisk färg läser ägare. Militära dagliga ändringar bygger inte om historisk provinsgeometri.

Sparformat 2 validerar enheters domän/styrka, ägare, befäl, fartygens vatten-/landposition, grannrutter, transportens symmetriska länkar/kapacitet, stridsdeltagare, fortgarnisoner, datum och ID-räknare före atomisk återställning. Ordinarie och övningssparningar har separata versionsmärkta IndexedDB-nycklar med egna senaste/föregående exemplar. Äldre nycklar lämnas orörda, och ett äldre format får ett tydligt meddelande vid laddning. Övningen startas först efter bevarad ordinarie sparning. Äldre format avvisas uttryckligen; ingen migration påstås i denna fas.

Krigsfientlighet finns bara i den godkända, tydligt märkta övningen. Ägande ändras inte av dess belägring; separat militär kontroll ändras. Fas 4 kan ersätta övningsfientligheten med formella krig/tillträde utan att UI börjar fatta spelbeslut.

## Fas 4 — diplomati, krig och fred

`src/sim/systems/diplomacy` delar rena förklaringar, validerade order, dag-/månadssystem och sparinvarianter. Diplomati läser aktuella militära utfall efter militärsteget. Krigets deltagarsidor härleder fientlighetsparen; tillträde, allierade och undersåtar läses av militärkärnan. Strid och belägring samlar förband från samma krigssida. Dagliga listor för ockupation/blockad kommer från faktiskt militärt tillstånd.

Fred validerar hela villkorspaketet innan någon mutation. Ägande, kontroll och kassaflöde ändras därefter tillsammans. Giltiga order i andra krig bevaras. Alla pengaröverföringar får två lika stora bokföringsposter; månadsprognosen och diplomatiska betalningar använder samma rena betalningsplan. Geografiska hotberäkningar görs vid erövring, inte för varje tomt dagsteg.

Snapshotfas 4 och World/envelope 3 inkluderar hela diplomat-/krigstillståndet. Scenariofingeravtrycket inkluderar data/diplomacy.json. De äldre v1/v2-lagringsplatserna bevaras; inga migreringsgarantier ges före Fas 8. Återställning avvisar bland annat cykler, motstridiga krigssidor, uppfunnen kontroll och felaktig bokföring atomiskt.

Diplomatipanel och fredsgranskning använder samma rena beräkningar som kommandokärnan, med alla texter i sv/en. Kartans diplomatifärger är presentation av världens relationer och krig. Ingen React-komponent skapar acceptansutfall, ägare, strider eller militärorder för andra länder.

## Fas 5 — nyttobaserad AI och lägesöversikt

`src/ai` delar kontext/beräkningar, strategiska kandidater, armé-/flottkandidater, controller, väntande förslag och validering. Månadens strategi följer befintlig ekonomi/kraft/personsimulering; taktik följs var sjunde dag. `WorldSession.issueAs` utför ordinarie validerade spelorder för ett land och återställer spelar-ID även vid fel. Systemorder är inte tillåtna AI-kommandon. AI läser ingen UI-klocka och har inga bonusresurser.

När motparten är människan fångas AI:s förhandlade avtal/fred som sparade förslag. Diplomatiska erbjudanden kostar ordinarie mission/power när de skickas; spelarens svar applicerar ett omprövat giltigt avtal utan dubbel kostnad. NPC–NPC-affärer kan avgöras automatiskt av samma modell. `respondAiOffer` är ett mänskligt kommando och får inte utföras av AI.

Snapshotfas 5, World/envelope 4 och v4-lagringsplatser omfattar AI-planstatus, hemprovins med provenans, cooldown/taktikdag, väntande erbjudanden, begränsad logg samt ackumulerade order-/fel-/bankrutträknare. Äldre v1/v2/v3-nycklar bevaras. Sparvalidering kontrollerar också loggorder mot själva kommandoschemat; loggen återexekveras inte.

Lägesöversikt och krönika läser enbart snapshots och skickar ordinarie kommandon. Markerikoner och text delar renderarens skärmpixelbudget, med valt/relaterat förband prioriterat och zoom-/militärläge för andra länder. Denna glesning ändrar ingen spelinformation eller simulering.

`tools/sim.ts` kör verklig AI och validerar invarianter varje år. `tools/create-ai-offer-fixture.ts` bygger browserprov genom samma rena kärna från en verklig exporterad sparning, utan testserver eller direkt påhittade avtalsutfall. Äldre fasers browserprov stänger uttryckligen av AI via dokumenterade UI-kontroller; Fas 5-proven kör normal aktiverad AI och samtyckesflöden.

## Fas 6 — rådslag, tillhörighet och kunskap

`src/sim/systems/interior` delar initiering, rena beräkningar, kommandon, dag-/månadssystem, rebellrörelser och referensvalidering. Tre nya datakataloger ingår i scenariot: interior, knowledge och identity. Kunskapsschemat kontrollerar unika spår och ordnade nivåer; katalogkontrollen granskar referenser före världsskapande. Inga nya DOM- eller nätverksberoenden finns i kärnan.

Dagordningen utökas efter militären med rebellernas mål/kontroll och efter diplomatin med religiöst missionsarbete. Vid månadsskifte sker ekonomi → gruppers lojalitet, kulturarbete, hela orosumman och upprorsprövning → statskraft/personutfall → AI. Vanlig ekonomi klampar inte skatteoro separat: den rena gemensamma uppdelningen summeras först och klampas en gång. Militärövningen behåller sitt isolerade tidigare ekonomibeteende och stänger av nya inrikesprocesser.

Rebellrörelser har separata aktörs-ID:n och ändrar inte landkatalogen. Deras verkliga uppbådsförband, strider, kontroll och förluster går genom befintlig militär. Aktiva rörelser bidrar till fientlighet utan att bli diplomatiska statskrig. Fred använder faktisk fientlighet när orelaterade strider/kontroll/rutter städas. Stridsstart väljer ett faktiskt fientligt par, även vid neutrala tredjeparter. Upprorsseger kan återställa en befintlig utslocknad identitet utifrån ursprungligt spelägande.

Betalda åtgärder granskar alla villkor före mutation. Ny myntförbrukning har egen interior-ledgerpost och statskraft använder befintlig earned/spent/overflow-bokföring. Regering, privilegier och kunskap ger härledda modifierare; cachen jämförs mot omräknade värden vid restore. Ägarförändring avbryter förlorade missions-/kulturuppdrag direkt och städar orelaterade rebellrörelser innan nytt tillstånd lämnas ut.

Snapshotfas 6, World/envelope 5 och v5-lagringsplatser inkluderar rådslag, härledda effekter, provenans, arbeten, kunskap, traditioner och uppror. Tidigare v1–v4-platser bevaras, utan påstådd migration. Validering skyddar dokumenterat ursprung, upprorets ursprungliga återbildningsland, arbetenas mål/tid, ID-räknare och aktörer även i avslutade rapporter.

UI visar separata rådslags-, religions-, kultur-, teknik- och traditionspaneler. Alla spelartexter ligger i sv/en; panelerna skickar kommandon och visar samma rena kostnads-/oroberäkningar som kärnan. Religions-/kulturkartorna får aktuella värden från snapshots, och uppdaterar färger utan att bygga om geometri. Uppmärksamhetsposter leder till faktiska uppror och pågående arbeten. `tools/create-interior-fixture.ts` gör browserunderlag från en verklig exporterad sparning genom ordinarie kommandon och simulerad tid, utan resursbidrag eller testserver.

## Fas 7 — händelser, handel och UI-kontext

`data/events.json` och zod-/referenskontrakten i eventSchema/eventCatalog tillför villkorade händelser, alternativ, kostnader, effekter, flaggor och faktareferenser. `src/sim/systems/events.ts` äger dragning, mål, kostnadsprövning, faktiska begränsade effektförhandsvisningar, tillfälliga effekter och AI-nytta. UI skickar `chooseEvent`; samma rena valfunktion används för AI. Spelarens kö pausar kalendern och kräver ett uttryckligt beslut. EventWindow är presentation; det drar inte slump eller ändrar regler. AI-loggens poängdelar bevaras vid beslutet.

`trade.ts` beräknar effektiv varumängd och begränsade priser från godkänd egen balans. Ekonomin använder aktuellt pris och bokför en separat handelsintäkt. Nästa månads pris beräknas efter månadsbokföringen. Alla historiska ägar-/identitetsluckor består; prisindikatorn är ingen dold fullständig marknad. Händelsemodifierare löper ut före dagens militär och ekonomi och räknas in i den befintliga validerade modifierarcachen.

Snapshotfas 7 och World/envelope 6 omfattar hela händelse-/handelstillståndet. Scenariofingeravtrycket inkluderar events och handelsbalansen. Sparvalidering kontrollerar referenser, datum, räknare, prisgränser/historik, ursprungliga handelsbaser, cache och bokföring före atomisk återställning. v6 har egna lagringsplatser; äldre v1–v5-byte bevaras utan migration. Framtida migrationer ligger kvar i Fas 8.

UI:s rikesinspektion och spelarland hålls åtskilda. Diplomatiförslag byter sammanhang när inspektionslandet byts; militära detaljer visar endast förband inom rätt register (inklusive dess rebellrörelse). `useActionFeedback` spärrar dubbelinskickning medan samma panel inväntar workersvar och visar lokal återkoppling. Utvecklingsknappar och kärna använder samma rena betalningscitat. Native dialog används för resursförklaringar och händelseark med Escape/fokusåtergång. `tools/create-event-fixture.ts` fortsätter en verklig UI-export med normal kalender, riktiga betalda utvecklingsorder och uttryckliga händelseval; inga datum, resurser eller historiska händelser injiceras.

## Fas 8 — kampanjgräns och version 1

`src/ui/campaign.ts` samordnar klient, aktiva regler, UI-kontext och lagring. `loadCampaign`-kommandot bygger en separat kärnkandidat och validerar hela världen innan workern byter session. Misslyckad inläsning lämnar den tidigare sessionen intakt. Meny, guide, inställningar, ljud och sparbibliotek ligger i separata UI-komponenter. Gränssnittet utför inga spelregler.

`src/data/mods.ts` lägger begränsade JSON-överlagringar ovanpå grunddatan. Objekt överlagras rekursivt och arrayer ersätts; förbjudna prototypnycklar avvisas. Samma schemas och referenskontroller validerar helheten, kompletterat med presentationsnycklar och tillåtna länkar. Fysisk karta, länder och härskare ändras inte av denna versions paket. Regelfingeravtryck beräknas från det verkliga innehållet. UI:s scenarioexporter är aktiva bindningar, medan workern får sitt eget validerade scenario. Därför använder kostnadsförklaringar och motor samma laddade modell.

Envelope 7 lagrar checksumma, värld och kampanjregler. Värld 7 tillför provinsbyggnader/byggarbete/härledd infrastruktur, byggbokföring och republikansk tradition. Frysta historiska schemas samt verifierade fingeravtryck avgränsar migrationer. Dessa läses först när laddning används, så den extra historiska motorn inte tynger den första menyvisningen. Se `docs/PHASE8_SAVE_MODEL.md` för stödda varianter, gränser och återhämtning.

Årsspararen observerar verkliga snapshots och nytt kalenderår, komprimerar utan att pausa samt skriver tre roterande poster per kampanj-ID. Varje köad snapshot behåller sina tillhörande regler vid kampanjbyte. En övergångsspärr förhindrar att workersvaret observeras under föregående kampanjs identitet innan de nya reglerna aktiverats. Lagringsfel får synlig status och begränsad återförsökstakt. Övningar årssparas inte och manuella sparningar ersätts inte av automatiken. Filexport levererar bytes oberoende av lokal lagringsframgång; misslyckad lokal kopia redovisas separat.

`src/sim/systems/civic.ts` äger byggkostnader, teknikvillkor, kalenderarbete, faktiska effekter, republikanska stabilitetskostnader och validering. Byggnadernas dagliga arbete sker efter datumsteget, före övrigt dagsarbete. Ägarbyten avbryter pågående byggarbete genom samma avstämning efter order och dagliga utfall. Skatt/produktion, handelsutbud, landrestid och försörjning läser verifierad härledd infrastruktur. Månadsvis republikansk återhämtning använder faktisk krigsutmattning. Spelrang härleds från aktuell total utveckling.

Lokala användarinställningar har eget versionerat schema, utanför världens deterministiska tillstånd. Ljud ligger som lokala original-WAV-filer och aktiveras av spelaren. Kartan respekterar Minska rörelser även för zoomövergångar. Nya prestandaprov mäter en riktig workerstyrd kalender och RAF-intervall vid verklig panorering/zoom i en mogen kampanj; mätgränser redovisas separat från funktionstesterna.

Kartkameran synkroniserar viewportens storlek och bevarar världsmittpunkt/relativ zoom vid layoutändring. Fokus behandlas som en uttrycklig engångsförfrågan, inte som en följd av varje nytt navigationssnapshot. Detta förhindrar att provinsrubrik, fönsterstorlek och kalenderuppdateringar återställer spelarens kameraval.


## Fas 9 Föreslagen fortsatt utbyggnad

[Version 2-planen](docs/PHASE9_PLAN.md) beskriver föreslagna nya tillstånd och modulgränser för befolkningsgrupper, marknader, politik, kunskap och väder. Förslaget behåller den rena kärnan, workergränsen och lokal körning, men kräver godkända val för datagränser, månadsordning, sparning och modellvärden före implementation. Den identifierar särskilt riskerna med dubbla befolkningssummor, dubbel handelsbokföring och fördelar från ländernas behandlingsordning. Nuvarande arkitektur och format 7 är oförändrade av denna dokumentationsfas.


## Fas 10A Presentation och befintliga beräkningar

RealmDesk skickar ingen spelorder utan leder till befintlig rapport eller vald egen provins. DevelopmentDecision visar developmentPreview, en ren tänkt jämförelse med economyBreakdown på en kopia av en enda provins. Den ändrar inga resurser, datum eller slumptillstånd. Bekräftelse använder samma developProvince-kommando som tidigare; kostnad och villkor valideras på nytt av workern. Simuleringsregler, värld och sparbehållare ligger kvar i version 7.

Renderaren har skilda täthetsnivåer, gemensam kollisionsbudget för text och symboler samt verkliga UI-rektanglar som undantag. Endast presentationen begränsas. Ett spelarlandsbyte kan rama in dess befintliga geometri; vanliga snapshots flyttar inte kameran. Små diagnostiska dataattribut gör skärmrektanglar och visningsnivå åtkomliga för browserprov. Inga speldata eller externa anrop tillkommer genom dem.

Den bevarade version 1 ligger fristående från dist och källcheckouten, med eget källarkiv, byggmanifest och lokala startinstruktioner. Sparning mellan olika portar har olika IndexedDB-ursprung; portabel filimport/export är den uttryckliga överföringsvägen.

## 10B: begränsade hushåll och gemensam personbokföring

populationSchema och balance.population validerar fyra fasta roller, ursprung, demografiska ledgerposter och fraktionsrester, projekt/stöd samt begränsad provinsjournal. ProvinceState.households äger grupperna; ProvinceState.population är en validerad summa. World.demography.service knyter enhets-ID/garnison till summerade ursprungsposter. InService i grupperna är en validerad cache av samma poster. Beredskap är begränsad av den gemensamma civila tillgängligheten.

src/sim/systems/population delar rena offerter, personallokering/återföring/förluster, månad/kommandon och återställningsvalidering. Produktion använder workforceFactor en gång. Månadsordningen tar gemensamma försörjningsofferter före statsbokföring, bokför därefter population och inrikespolitik, och uppdaterar sedan handelspriser. Den tidigare separata befolkningsårstrenden är borttagen. Militära förluster använder faktisk besättning, inte fartygens styrketal. Sammanslagning behåller enhets-ID och ursprung.

UI läser samma supplyQuote/populationQuote som kärnan och skickar två nya kommandon. Native dialog, lokal åtgärdsspärr, explicit bekräftelse och fokusåtergång följer 10A. Huvudkortets befolkningsgenväg leder till vald egen provins eller den första egna; inga regler ligger i rendering/UI. Fyra rollfärger kompletteras med text/antal och fördjupning fälls ut vid behov.

World och sparbehållare har version 8. Snabbplatser använder v8 utan att skriva över tidigare nycklar. Format 1–7 avvisas begripligt enligt beslutad separat version 1; ingen migration gissar grupp-/personursprung. Alla nya värden ligger inom redan validerat balance.json, ingår i fingeravtryck och följer samma modd- och kampanjisolering. Se docs/PHASE10B_MODEL.md för identiteter och begränsningar.

Atlasens förbands- och fortmarkörer återanvänder oförändrade Pixi-objekt mellan snapshots. Ändrad stil/besättning, borttagning, rutt och urval synkroniseras fortfarande. Ritbegäranden samlas till nästa RAF; zoomens pågående RAF kan rita direkt och avbryter då en överflödig köad ritning. Avmontering avbryter båda typerna av schemaläggning. Detta påverkar endast presentation, inte simuleringens klocka eller kommandon.

## Spelarfeedback, fristående tillägg efter 10B

FeedbackDialog har ett enda utkast i React-minnet och en gemensam öppningsflagga i UI-storen. Huvudmeny och atlas leder till samma dialog. Text eller spelunderlag läggs inte i världen, sparformatet, IndexedDB eller lokal långvarig lagring. Rapporten fångas efter en vanlig pausorder; misslyckad paus redovisas utan att blockera textinmatning. Ett påbörjat utkast behåller sitt ursprungliga spelunderlag även när rutan stängs och kampanjen sedan fortsätter. Rensa skapar ett nytt underlag från det senaste läget.

feedbackReport separerar språk/formatterad text från dialogen och bygger en kodad mailto-länk. data/feedback.json anger den uttryckligen godkända offentliga mottagaren och byggbeteckningen 10B-feedback-1; beteckningen ska uppdateras vid nästa testleverans. Samma konfiguration valideras vid datakontroll och inläsning. Länkar längre än produktgränsen 2 000 tecken erbjuds inte; kopiering och UTF-8-textfil behåller hela rapporten, upp till formulärets gräns på 10 000 textenheter. Denna gräns är ett försiktigt produktval, inte ett löfte om alla mejlklienters stöd. Ingen nätverksmottagare, SMTP-nyckel eller leveranskvittens finns. Verkligt mejl skickas först i spelarens mejlklient, utanför spelet.

## 10C: fysiska marknader och motpartsbetalningar

src/sim/systems/market separerar arbets-/behovsmodellen, rutter, offerter/kommandon, daglig färd och gemensam månadsavräkning samt validering. Varor är heltal i tusendelar, pengar i hundradelar. En enda varuidentitet omfattar förråd, färd, konsumtion, försämring och förlust; motsvarande penningidentitet omfattar hushållsanslag, avräknade köp, import, frakt, leveransreserv och återbetalningar. monthlyEconomy bokför inte dessa intäkter en gång till. Befolkningen använder bokförd fysisk konsumtion före tillväxt; prisindex uppdateras efter marknadens avräkning.

Rutter använder MilitaryTopology med komponentdelat hav och känt ägt land. Ett färskt åtkomstnät inom varje ruttfråga eller gemensam marknadsdag återanvänder oförändrade krigs-, tillträdes- och flottkontroller; inga tillståndsberoende rutter sparas mellan frågor. Proportionell fördelning använder stabila ID:n för lager och köparkassa, och en månadsrotation för den globala försändelsegränsen.

World/envelope 9 sparar lager, fraktionsrester, priser, avtal, väntande erbjudanden, faktiska färdkanter, leveransreserver och avtalets senast beräknade frakt. Marknadsvalideringen kontrollerar dessa vid återställning även för en kartlös session; pågående färd kräver topologi. v9-nycklar lämnar äldre platser intakta. Format 8 avvisas med hänvisning till bevarad 10B, utan påhittade övergångslager.

TradePanel skickar kommandon via den vanliga workern och visar core-offerten före bekräftelse. Kartan får endast ruttpunkter för visning. ai/markets använder samma offerter och issueAs-gräns; riktiga mänskliga svar kan inte kringgås genom att AI tillfälligt byter spelarrike. Feedbackbyggbeteckningen är nu 10C-markets-1. Inget nytt paket eller serverberoende ingår.

AI:s budgetcache ligger bara i AiContext, som redan är ett avgränsat underlag för ägare, styrkor och underhåll. context() byggs om efter varje order, så nya utgifter och styrkor får nya offerter. Marknadens behovscache lever bara under ett marketCandidates-anrop. Ingen av dessa beräkningshjälper ingår i sparad värld.

## 10D: gemensam politisk projektkärna

sim/systems/governance delar rena offerter/inflytande/lojalitetsunderlag, projektbetalning och månadsarbete samt validering. Alla länders underlag fångas innan något projektutfall verkställs, efter marknad och hushåll. Stabila ID:n bestämmer avrundning och riskordning. Projektets utgift, återstående månadsskiften, engångsmotreaktion, områdesval och återhämtning serialiseras i world10. Historiskt governmentSchema för startkatalogen förblir fem kategorier; gameplayGovernmentSchema tillåter de två nya spelutfallen.

Interior modifiers byggs från aktiva områdesval en gång, och samma provinsoro/rebellmotor används. Inga parallella politiska befolkningar eller nya automatiska rebellstyrkor finns. Regeringsbyte rensar oförenliga ämbeten, äktenskap och väntande äktenskapsmissioner utan att döda historiska personer.

GovernancePanel visar core-offerten i native dialog före workerkommandot. Lokal spärr hindrar dubbla betalningar under väntan. Explicit fokusomslag håller tangentbordet i dialogen, stängning återför fokus. Förklaringar och dialogtexter kommer från båda språkfilerna. AI:s sparpreferens påverkar endast frivilliga kandidater; den använder fortfarande samma verkliga kassa, reserv och statskraft.

Nya format10-nycklar och kampanjidentitet isolerar sparningar. En äkta bevarad v9-export används i kärn- och browserprov för ett begripligt avslag utan mutation. Den notariserade 10C-leveransen lämnas orörd.
