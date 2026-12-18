# Saecula — speldesign

## Vision
Spelaren leder ett suveränt land genom århundraden i ett historiskt storstrategispel med realtid och paus. Ekonomi, handel, politik, diplomati och krig hänger ihop. Historien erbjuder förutsättningar och möjligheter, men låser inte utfallet. Andra länder driver egna intressen även när spelaren avvaktar.

Varje resurs ska ha en redovisad källa. Varje beslut ska innebära en avvägning. Alla spelvärden ska kunna förklaras i en tooltip, en ruta som visar hur talet har räknats fram. Små länder ska kunna utvecklas genom handel och diplomati. Olika regeringsformer ska ge olika spelstilar.

## Omfång och prioritet
Version 1 omfattar Europa, Nordafrika och Främre Orienten, från 1 januari 1444 till 1836. Datum och spelnamn finns i `data/game.json`. Det långsiktiga målet är hela världen och åren 1337–1836.

MÅSTE, i faserna 0–8: karta, tid, länder och härskare, ekonomi med varor, statskraft, landmilitär och enkel flotta, krig och fred, diplomati med redovisade acceptanspoäng, regionalt hot vid expansion, stabilitet och uppror, adel/präster/borgare, religion, kultur, teknologi, traditioner, händelser, förenklad handel, AI samt spara/ladda.

BORDE, först efter godkännande: befolkningsgrupper, marknader med utbud och efterfrågan, fler regeringsformer och reformer, fler intressegrupper, geografisk kunskapsspridning, årstider/väder, detaljerad sjökrigföring och handelsavtal.

SENARE, först efter godkännande: global karta, upptäcktsresor och kolonisering, start 1337, digerdöden, flerspelarläge och skrivbordsapp.

## Godkända grundval
- Alternativ A godkändes av beställaren: TypeScript strict, Vite, PixiJS med WebGL, React och Zustand. En riktig Web Worker etableras och verifieras i Fas 0.
- Spelregler hör hemma i ren TypeScript. Gränssnittet visar tillstånd och skickar kommandon; rendering är en separat konsument.
- JSON valideras med zod. Svenska är förstahandsspråk; engelska finns från grunden. Ingen server, inloggning, telemetri eller fjärrhämtning i spelet.
- Egen visuell grund: pergament, bläck, diskret kartnät och kompass. Ingen extern bild, musik eller font i Fas 0.
- Fas 0 visar ett tomt kartblad, inte påhittad geografi, gränser eller ekonomiska tal. Ingen spelklocka, ekonomi eller landdata implementeras före respektive fas.

## Godkända kartbeslut och senare öppna val

Beställaren har valt källkombination A, Lambert azimutal ytriktig projektion, ytterkant 25°V–65°Ö/15°N–72°N och tre separata nordiska länder med Kalmarunionspost. Den 14 oktober 2026 godkändes även geografiska rekonstruktionsförenklingar med låg säkerhet och tydlig märkning; motstridiga uppgifter lämnas olösta. Se [beslutsloggen](docs/PHASE1B_DECISIONS.md).

Bildens [designmotivering](docs/DESIGN_REFERENCE.md) tillämpas nu i atlasvyn: mörkblå ram, dämpat guld, pergament och kartbordskänsla. Slutåret är fortfarande 1836 även om bilden visar 1844. Originalbilden distribueras inte.

Provinser genereras inom dokumenterade egna regionskisser, med separata större landkomponenter och låst seed. En tilldelad ägare betyder förenklat territoriellt styre i kartmodellen, inte att alla historiska rättsanspråk eller lokala rättigheter är avgjorda. Skisser med lika prioritet och olika ägare lämnar sitt överlapp olöst. Hov-/residensmarkörer betyder inte att härskaren befinner sig där exakt på startdagen.

Fas 2:s balans-/personmodell och gzip-JSON med IndexedDB har godkänts som alternativ A. Se docs/PHASE2_DECISIONS.md och docs/PHASE2_MODEL.md. Senare arkitektur-, data-, balans- och omfångsval kräver fortsatt A/B/C.

## Fasordning
0. Grund: repo, verktyg, dokumentation, tom renderad karta.
1a. Källutredning för gränser/regioner 1444; rekommendation och godkännande.
1b. Kartgenerering, cirka 500 landprovinser/80 havszoner, startdata, kartlägen och interaktion.
2. Stat, tid, härskare, statskraft, ekonomi, utveckling, grundläggande spara/ladda.
3. Militär, rörelse, försörjning, strid, belägring, enkel flotta och rapporter.
4. Krig, fred, diplomati, hot och koalitioner.
5. Nyttobaserad AI och 100 års körning utan rendering.
6. Inrikespolitik, uppror, religion, kultur, teknologi och traditioner.
7. Händelsemotor, minst 60 egna händelser och förenklad handel.
8. Sparversioner, årsautosparande, menyer, guide, ljud, balans och prestanda.
9. Plan för BORDE, utan implementation före godkännande.

## Kvalitet och fasstopp
Varje fas ska ha gröna relevanta tester, inga TypeScript-fel, fungerande `npm run dev`, uppdaterad README och redovisade externa resurser i CREDITS.md. Beställaren får sammanfattningen med rubrikerna Klart och verifierat, Inte klart, Kända problem och Så testar du själv. Därefter krävs ett nytt ”kör”.

Prestandamålen för version 1 är ett spelår under tio sekunder vid högsta hastighet och 60 bilder per sekund vid panorering/zoom på en vanlig laptop. Dessa mål kan inte verifieras med Fas 0:s tomma karta.

## Fas 2 — genomförd stat och tid
Spelaren väljer ett av länderna med territorium. Ren kärna och worker sköter paus, hastighet 1–5 och kalenderdagar. Regering/Ekonomi visar belagda personer eller uttryckliga luckor, statskraft, bokföring, rådgivare, skattenivå, stabilitet och lån. Egen provins kan utvecklas med pengar och rätt slags statskraft, också under paus.

Historiska personer får inga godtyckliga namn eller färdighetsomdömen. Alla startar neutralt med 3/3/3. Vid modellmässig död blir obelagd succession okänd och legitimiteten minskar; inget historiskt dödsdatum framtvingas. Förmyndarskap avslutas vid den egna vuxenåldern 16, inte enligt ett påstått universellt medeltida lagverk. Arvsreferens stöds men ingen obelagd startarvinge skapas.

Ekonomin är en dokumenterad abstrakt modell, med fasta grundpriser för 13 varor; handelsflöden/prisrörelse väntar till Fas 7. Regeringsformer klassas i grunddatan; fördjupade skillnader, val, reformer och inrikespolitik väntar till senare faser. Militär införs i Fas 3; AI väntar till Fas 5.

## Fas 3 — genomförd militärgrund
Alla A-val är godkända: originala enhets-/balansvärden, rekrytering från grunden, separat övning samt enkel provinsförsörjning, spelbefäl och flotta. Ordinarie spel får rekrytering, rörelse, underhåll, påfyllning och modellfästningar. Övningsläget ger land-/sjöstrid, reträtt, belägring, transport, blockad och redovisade rapporter. Politisk ägarkarta och militär kontroll är skilda. Krigsförklaringar, fred och diplomati väntar till Fas 4; övningsmotståndaren är ingen färdig AI.

Militärdata och formler beskrivs i docs/PHASE3_MODEL.md. UI visar kostnader/orderresultat och skickar kommandon till samma rena kärna. Övningssparningar hålls skilda från den bevarade ordinarie världen. Grundmodellen ger olika roller åt infanteri, kavalleri, tidigt artilleri, kontraktsförband, uppbåd och de fyra sjötyperna, utan historiska numeriska anspråk.

## Fas 4 — genomförd diplomati och krig

Alla tre A-val är godkända i docs/PHASE4_DECISIONS.md. Neutral diplomatisk start utan obelagda allianser/vasaller/rivaler bevarar dokumenterade unioner separat. Begränsade diplomater, tolv handlingar, synliga acceptansskäl, allierades inträde, riktiga krig/mål/poäng/trötthet och fredsvillkor är kopplade till militär och ekonomisk bokföring. Erövring ger regional oro och möjliga försvarskoalitioner. Religion/handelsintressen/historiska rättsanspråk utan data får ingen påhittad effekt.

Docs/PHASE4_MODEL.md beskriver egna formler, fredsbetalningar, tribut, vasallskap, frisläppande, spelterritoriellt återskapande och sparformat 3. Reaktioner ger erbjudanden och svar; full strategisk AI/egna militära order ligger kvar i Fas 5. Äldre sparplatser bevaras utan tyst migration.

## Fas 5 — genomförd AI och lägesöversikt

Alla tre A-val är godkända i docs/PHASE5_DECISIONS.md. Nyttobaserad strategi månadsvis och militär uppföljning var sjunde dag använder samma kommandon, kostnader och information som spelaren. Budget, utveckling, rekrytering, försvar, diplomati, krig, fred och enkel flottplanering är inkopplade. Människans rike styrs bara efter uttryckligt observationsval; inkommande förhandlade avtal och fred kräver eget svar. Teknik/traditioner/intressegrupper kopplas in i Fas 6 när systemen finns.

Rikets läge, Världens puls och granskningsbara förslag följer bildens mörkblå/guld/pergament. Kartmarkörer delar en kollisionsbudget och prioriterar egna/fiendens styrkor i översikten. Sparformat 4 bevarar AI-tillstånd och väntande förslag; äldre platser lämnas orörda. Modellen dokumenteras i docs/PHASE5_MODEL.md. Verifiering i PHASE5_VERIFICATION.md: 97 kärn-/dataprov, 20 browserprov och 100 års faktisk AI med 48 krig, fyra ägarbyten och noll krascher/bankrutter/avvisade order. Sen kampanjfred och växande skattkamrar är kända balansbegränsningar. Fas 6 inväntar ett nytt ”kör”.

## Fas 6 — genomförd inrikespolitik och kunskap

Samtliga A-val är godkända i docs/PHASE6_DECISIONS.md. Rådslag med adel, präster och borgare, privilegier, centralisering, orons fulla uppdelning och verkliga rebellstyrkor är införda. Uppror kan tvinga eftergifter eller återbilda en befintlig utslocknad identitet ur den ursprungliga spelkartan. Regeringskategorier ger egna redovisade spelprofiler utan att fylla okända historiska fält.

Religion/kultur har grupper, tolerans, missioner och primär/accepterad spelkultur. Det källgranskade urvalet ger tre institutionella religionsanknytningar och inga provinsdemografiska etiketter; alla sådana startluckor kvarstår utan straff. Explicit valt missions-/kulturarbete skapar märkta spelutfall. Reformationens händelsekedja ligger kvar i Fas 7 enligt godkänt val.

Tre teknikspår har 30 meningsfulla steg vardera, sju gemensamma traditionsgrupper har sju steg och de 21 huvudländerna har varsin unik originalprofil. AI använder samma kostnader och order. World/envelope 5 sparar allt pågående tillstånd och bevarar äldre platser. Modellen står i docs/PHASE6_MODEL.md och resultat/begränsningar i PHASE6_VERIFICATION.md. Slutbalans och migrationsarbete är inte införda från senare faser. Fas 7 kräver ett nytt ”kör”.

## Fas 7 — genomförda händelser, handel och UI/UX

Fasen och samtliga tre A-val är godkända i docs/PHASE7_DECISIONS.md. 64 egna händelser med 128 alternativ använder villkor, sannolikhet, återhämtningstid, kedjor och verkliga effekter. Människans val väntar på uttryckligt svar med kostnads-/effektförhandsvisning. AI använder samma regelväg och redovisad nytta. Historiska ankare öppnar möjligheter som kan utebli. Reformationens möjliga förlopp ändrar inte okänd provinsdemografi.

Förenklad handel använder faktiskt produktionsvärde, egen separat handelsintäkt och begränsade varupriser med sparad historik. Alla tal är öppet dokumenterad spelbalans. Krig, kontroll och blockad påverkar intäkten. Fullständiga marknader och handelsavtal förblir senare omfång.

Den beställda UI/UX-genomgången har förbättrat rikesnavigation, kontext, läsbarhet, kostnader, lokal återkoppling, öppningsbara resursförklaringar, datum i smal vy och nya händelse-/handelspaneler. World/envelope 6 bevarar äldre lagringsplatser. PHASE7_VERIFICATION.md redovisar 150 kärn-/dataprov, 32 browserprov och en faktisk hundraårig AI-kampanj. Fas 8 kräver ett nytt ”kör”.

## Fas 8 — version 1:s sammanhängande upplevelse

Beställarens klartecken 18 oktober 2026 godkänner Fas 8 och fortsatt visuell/upplevelsemässig putsning. Samtliga fyra ursprungliga och två kompletterande A-val är uttryckligen godkända i docs/PHASE8_DECISIONS.md. Den illustrerade menyn introducerar världen; atlasen är arbetsytan. Ny kampanj, sparbibliotek, kort guide och lokala inställningar ger en tydlig väg in och tillbaka. Egna CC0-ljud är frivilliga och diskreta.

Namngivna sparningar, tre årssparningar per kampanj och verifierade äldre migrationer kompletterar filimport/export. Lokala JSON-överlagringar valideras inför ny kampanj och följer med sparfilen. Värld 7 innehåller de tidigare saknade byggnaderna och republikansk tradition, medan spelrang beräknas från verklig utveckling. Alla är märkta originalmodeller. Slutbalansen prövas med flera nya faktiska kampanjer och aktuella prestandamätningar; kända förenklingar ska stå öppet i slutrapporten.

Inget från BORDE/SENARE har införts. Fas 9:s plan kräver nytt klartecken efter Fas 8:s verifierade stopp.

Fas 8 är färdig och verifierad 18 oktober 2026. Se PHASE8_VERIFICATION.md för alla slutkontroller, två faktiska hundraårskampanjer, mätt kalender-/kartfart och kvarstående databegränsningar. Stanna före Fas 9 tills beställaren ger nytt klartecken.


## Fas 9 Plan för version 2

Beställarens ”kör 9¨” den 18 oktober 2026 godkänner Fas 9:s planeringsarbete enligt byggpromptens avsnitt 13. [Fortsättningsplanen](docs/PHASE9_PLAN.md) täcker samtliga åtta BORDE-områden och rekommenderar en stegvis ordning med spelbarhet och UI/UX som krav i varje del. Föreslagna 10A–10H omfattar läsbar karta/beslut, befolkning, marknader/handelsavtal, regering/intressegrupper, kunskapsspridning, årstider/väder, fördjupad sjökrigföring och samlad verifiering.

Planens fyra A/B/C-val gäller ordning, nya startdata, teknisk omfattning och äldre kampanjer. De är rekommendationer inför beställarens beslut. Inga nya spelregler, data, resurser eller sparformat införs i Fas 9. Version 2:s genomförande och SENARE kräver eget klartecken. Resultat och aktuella kontroller redovisas i [fasrapporten](PHASE9_VERIFICATION.md).


## Fas 10A Godkänt kartbord och beslut

Beställaren har valt A i alla fyra planfrågor och beställt 10A med fortsatt betoning på ett snyggt och inspirerande UI/UX. Se docs/PHASE10A_DECISIONS.md. Denna del ger en läsbar atlas med anpassad detaljnivå, ett kartutsnitt för det valda riket, ett samlat nästa drag och granskning av provinsinvestering före betalning. En separat version 1 är bevarad och startprovad. Spelvärld, balans och format 7 ändras inte av denna presentationsdel. Befolkningsgrupper och senare system börjar först efter nästa godkända fasstopp.

## Fas 10B: hushåll och försörjning

Beställaren har godkänt 10B och samtliga tre A-modellval; se docs/PHASE10B_DECISIONS.md. Fyra fasta hushållsroller delar den befintliga modellfolkmängden. Ett redovisat försörjningsmått, betald nödhjälp och yrkesomställning kopplas till produktion, tillväxt och oro. Personer i arméer, flottor, garnisoner och uppror räknas ur samma invånarunderlag och bevarar sitt ursprung. Modellantaganden och historisk identitet hålls skilda. Okänd folkmängd förblir okänd.

World/envelope 8 börjar med nya kampanjer enligt fortsättningsplanens A. Version 1 och dess originalsparningar används i den separat bevarade leveransen; ingen automatisk omvandling av format 1–7 ingår. Exakta formler och avgränsning står i docs/PHASE10B_MODEL.md. Marknader och handelsavtal väntar till nästa uttryckligen beställda del, 10C.

## Fas 10C: förråd och verkliga affärer

10C och samtliga tre A-modellval är godkända. Tretton varor produceras med en delad arbetsinsats, lagras lokalt och förbrukas av hushållen inom deras uttryckligt modellerade köpkraft. Regionala prisområden ger begränsade prisindex men ingen automatisk åtkomst. Betalda avtal behöver en verklig väg, tid, kapacitet och motpart. Export kan konkurrera med framtida egen försörjning; reservvalet och offerten visar avvägningen.

Import hålls i leveransreserv och säljaren betalas vid ankomst. Förluster och avbrott avvecklar varor och pengar med separata poster. Den gamla extra handelsandelen ersätts. AI använder samma kommandon och väntar på människans svar. World/envelope 9 börjar med nya kampanjer. Format 8 spelas i separat bevarad 10B, format 1–7 i version 1. Se docs/PHASE10C_MODEL.md och docs/PHASE10C_DECISIONS.md. Tidigare stopp före 10D ersätts av klartecknet nedan.

## Fas 10D: ett rike att forma

Samtliga tre A-val är godkända 22 oktober 2026. Sex politiska intressen delar exakt 100 inflytandepoäng och har egen lojalitet. Ekonomiskt månadsunderlag påverkar institutionell vikt; yrke innebär ingen given lojalitet och inga extra invånare skapas. Rådslaget visar val mellan två vägar inom vart och ett av sex reformområden. Centralisering, privilegier och regeringsbyte använder samma betalda projektmodell. Kostnad dras vid start, effekter först när arbetet är klart. Stöd, motstånd, möjlig motreaktion, pausvillkor och 24 månaders återhämtning redovisas.

Förvaltningsmonarki och rådsrepublik kan uppstå genom betalda spelbeslut med villkor. Historiska startstyren och personer fylls inte i. Normal AI använder samma kommandon och kan spara till större reformer. World/envelope 10 börjar med nya kampanjer; format 9 spelas i bevarad notariserad demo 1.1. Se docs/PHASE10D_MODEL.md och docs/PHASE10D_DECISIONS.md. 10E är inte beställd.
