# Datakällor och osäkerhet

## Fas 0
Ingen historisk geografi, landlista, härskardata, befolkning eller provinsägare har importerats. Den synliga kartan är ett eget, tomt kartblad. Rutnätet är dekorativt och saknar geografiska koordinater. Inga gränser presenteras som historiskt verifierade.

Startdatumet 1444-01-01, slutåret 1836 och regionomfånget kommer från beställarens uppdrag. Seed 42 är en ändringsbar teknisk testinställning, inte historisk data. Appnamnet ligger i konfigurationen.

## Utredning i Fas 1a — historiskt arbetsläge

Beställaren godkände Fas 1a den 13 oktober 2026. Resultat, direkta källänkar, licenser, osäkerhet och arbetsinsats finns i [rapporten](docs/HISTORICAL_SOURCES_1444.md). Vid fasens avslut var alternativ A en rekommendation och ingen geografi importerad. Källvalet och senare kartval godkändes därefter, se Fas 1b nedan. Bildens designmotivering finns i [designreferensen](docs/DESIGN_REFERENCE.md). Moderna politiska gränser får inte bli startgränser 1444.

Rapporten ska jämföra tillgängliga historiska GIS-källor och alternativ för 1444 med:
- Exakt källa, utgivare, länk, version och tidsmässig täckning.
- Licens och eventuella krav på attribution/vidaredistribution.
- Geografisk täckning, detaljnivå, precision, historisk tolkning och konflikter.
- Behov av handarbete och sammanställning; uppskattad arbetsinsats.
- Alternativ A/B/C, en rekommendation och vad som blir osäkert i varje alternativ.

Ingen historisk källa eller kartprojektion väljs före godkännande.

## Krav på framtida startdata
Varje land och varje provinsägare får en källreferens (`source`) och säkerhet (`confidence`: hög, medel eller låg). Förenklade eller osäkra gränser ska beskrivas här med berörda ID och motivering. Provinser är spelindelningar, inte automatiskt historiska förvaltningsområden. Även kultur, religion och befolkning behöver redovisad källa eller uttrycklig uppskattning.

Sverige, Danmark och Norge ska modelleras i Kalmarunionens historiska sammanhang. Varken dagens gränser eller en odokumenterad förenkling godtas som verifierad startdata.

## Fas 1b — kart- och datagrund
Godkända val finns i docs/PHASE1B_DECISIONS.md. Natural Earths fysiska 10m-lager har hämtats från revision `ca96624a56bd078437bca8184e78163e5039ad19`. Exakt fil, URL, kontrollsumma och hämtningsdatum finns i `tools/sources/natural-earth/manifest.json`. Inga moderna politiska polygoner hämtas.

Den fysiska geografin är modern och används som dokumenterad förenkling. Kartmasken förenklas inom 1,5 projicerade kilometer, floder inom 1 km. Sjömasken tar med källans naturliga Lake-objekt; Reservoir-objekt tas inte med. Bland annat saltsjöar och förändringar i naturliga sjöar behöver fortsatt granskning. Kustflaggan är geometriskt beräknad; den bevisar inte att en historisk hamn fanns.

`data/map.json` innehåller 500 genererade landprovinser och 80 havszoner. De är spelindelningar inom egna granskade regionmasker, inte påstått verifierade förvaltningsområden. Namn kommer från regionen och en löpande ordning inom regionen; suffixet är ingen historisk administrativ indelning. Ägare och kontrollant är samma förenklade karttilldelning där belägg och godkänd rekonstruktion räcker. Juridiska anspråk och lokala rättigheter är inte därmed avgjorda. Olösta regioner och underlagsluckor har båda referenserna null.

148 egna land-/områdesidentiteter och Kalmarunionens medlemskap är sammanställda från 223 källreferenser. `confidence` på dessa poster avser enbart den angivna identiteten/tidsförhållandet. Tillstånd att använda ett uppskattat område anges separat: `ownerAssignmentAllowed` och `geometryConfidence: låg`. Alla 21 huvudländer finns. En del extra poster avser dynastier, lokala herravälden eller omstridda områden som inte automatiskt är självständiga spelbara länder.

De regionala rapporterna beskriver exempelvis att Murad II regerar i januari före augusti, Serbiens restitution sker först juni, Orkneys övergång till Skottland sker 1468, och Gibraltar erövras först 1462. På atlasblad måste varje panel och tidslager granskas separat. Dessa datumproblem gör blind återanvändning av senare kartor felaktig.

Den 14 oktober 2026 godkände beställaren rekonstruktionsalternativ A: dokumenterade geografiska förenklingar med låg säkerhet och tydlig uppskattningsmärkning, samtidigt som historiska motsägelser lämnas olösta. Godkännandet ger ingen noggrannhetsgaranti.

## Regionernas belägg och begränsningar
De tre originalunderlagen `tools/sources/reconstruction-west.json`, `reconstruction-central.json` och `reconstruction-east.json` innehåller varje regions egna polygon, ägare eller uttryckliga null, datumanknutna belägg, käll-ID, motivering och begränsningar. `data/reconstruction.json` är den normaliserade sammanställningen. Projektet har inte avritat modern politisk GIS eller importerade historiska spelpolygoner. Särskilda stadsnära former är begränsade geografiska proxyområden, inte fulla högstifts-/furstendömesgränser.

Högre uttrycklig prioritet går före lägre. Två egna ägarskisser med samma prioritet som överlappar får en separat olöst zon; det är en osäkerhet i skisserna och inte bevis för en historisk tvist. Hela återstoden utan attribuerbart underlag får `unresolved-source-gaps`, inte närmaste huvudstad. Slutliga ID, per-provinskoppling och källhänvisning finns direkt i map.json. Kör färdigkontrollen och läs fasrapporten för aktuella antal uppskattade respektive olösta områden.

I England–Frankrike-områden avser den förenklade ägarreferensen särskilt territoriell kontroll. Rättsliga anspråk på kronorna är skilda frågor. Aragons iberiska delar, Sicilien, Sardinien och Neapel återges som olika kronregioner under samma kartpost, inte som en modern enhetsstat. Gotland, Kazan, Krim, Serbiens januarikontroll och Ramazans succession förblir uttryckligt olösta. Nordliga tributzoner, många små herravälden och stora delar av Sahara/steppen/Arabien saknar heltäckande kontrollbelägg och fylls inte som tom, obebodd mark.

Huvudorts- och residensmarkörer har egna ungefärliga koordinater med källa. Exempelvis Bryssel är ett burgundiskt hovresidens, Graz ett habsburgskt residens och Valladolid ett belagt hov-/cortescentrum från Juan II:s tid. Ingen markör påstår en härskares exakta vistelse 1 januari 1444. Fysiskt bortfall av små kustöar kan flytta en visningspunkt högst 5 km till samma ägares land, utan att fylla en olöst landzon.

## Miljö, kust, hamn och sund
Natural Earths Range/mtn- och Desert-polygoner klassar den representativa provinsens punkt. Övrig terräng använder en dokumenterad grov spelmodell i `data/geography-model.json`: potentiell nordlig skog inom den uttryckliga boxen, annars öppen mark. Detta är inte uppmätt skogstäckning, jordbruk eller platthet år 1444. Alla miljöbedömningar har låg säkerhet. Klimat delas grovt i kallt, torrt eller tempererat efter dokumenterade latitud-/regionregler, inte en importerad Köppen-klassning. NOAA/NASA är bakgrundsreferenser för begreppen; de stöder inte de egna exakta trösklarna.

Kustkontakt beräknas geometriskt. `data/geographic-links.json` anger egna uppskattade sundsändar och tänkbara landningsplatser. Sund måste förbinda två skilda landprovinser; de läggs i grannskapet men ger inga militära regler i kartfasen. Hamnflaggan är en tilldelad spelplats med låg säkerhet, inte ett belagt medeltida hamnläge eller en kapacitet. En kust utan flagga kan ha haft hamnar.

Religion och kultur har ännu ingen tilldelning. Utveckling, varor och befolkning finns från Fas 2 som uttryckliga speluppskattningar, inte historiska mätningar. Grönt bygge eller `complete: true` i kartfasens kontrollverktyg betyder aldrig att all historisk geografi är verifierad.

## Fas 2 — personer och spelmodell
Beställaren godkände alla tre A-val i `docs/PHASE2_DECISIONS.md`. `data/rulers.json` sammanställer 53 personer, 88 styresposter och 95 direkta faktareferenser från `tools/sources/rulers-*.json`. 54 styresposter har en namngiven härskare; övriga kan avse kollektiva institutioner eller en uttrycklig forskningslucka. 60 landposter saknar egen styrespost. Hela katalogen har 148 politiska identiteter. Tomma person-/styresfält är inte bevis för att ett område saknade styre. Alla 21 huvudländer har en daterad post, inklusive de dokumenterat osäkra/kollektiva ledningarna.

Regionala granskningar står i `docs/RULERS_WEST.md`, `RULERS_CENTRAL.md` och `RULERS_EAST.md`. Kalmar och den polsk-ungerska monarken delar person-ID. Aragons och Österrikes kompositer kan inte beskrivas fullt av ett ensamt härskar-/regentpar. Samregering och magistrater har inte felaktigt förvandlats till förmyndare.

Exakta födelsedagar används bara där granskningen stöder dem. Ett ensamt födelseår ger ett åldersintervall, inte en påhittad 1 januari-födelsedag. Milanos motstridiga födelsedag lämnas null; Sachsens motstridiga år 1411/1412 lämnar både år och datum null. Källornas historiska datumstilar har inte konverterats. Portugal börjar korrekt med en elvaårig kung. Inga startarvingar har tillräckligt granskat underlag och deras fält är null.

Regeringskategorierna är grova spelklassningar; exempelvis schweiziska Landsgemeinde passar inte säkert någon enumklass och lämnas okända. Neutral förmåga 3/3/3 är balans, inte en bedömning av personernas historiska förmåga. Dödsrisken är en seedad spelmodell; okänd ålder använder en öppet redovisad allmän spelrisk och gör inte personen odödlig. Historiska dödsdagar/successioner tvingas inte fram.

`data/balance.json` och `docs/PHASE2_MODEL.md` redovisar ekonomisk utveckling, varuval, abstrakta priser, arbetskraft, befolkning, skatt, kostnader och lån. Dessa egna tal har låg säkerhet som historiska uppgifter. 226 olösta landprovinser får ingen påhittad ekonomisk bas. Personartiklar används enbart för fakta; ingen text, porträtt, karta eller skyddad databas kopieras. Den tidigare Orléansreferensens författarattribution rättades till Georges Tessier i rå- och normaliserade källposter; kartans geometri och käll-ID är oförändrade.

## Fas 3 — militär originalmodell och kartbegränsningar
Alla tre A-val är godkända i `docs/PHASE3_DECISIONS.md`. Enheter och balans är originaldata i `data/military.json`, med source och låg historisk säkerhet. Ordinarie spel har inga obelagda startarméer, flottor eller historiska befäl. Spelbefäl är genererade roller med nummer och seedade egenskaper, tydligt skilda från personkatalogen. Modellfästningsnivå 0 betyder inte belagd frånvaro av historiska befästningar. Kostnader, styrkor, försörjning och stridskurvor redovisas i `docs/PHASE3_MODEL.md`.

Övningen är en fiktiv modellkonfrontation mellan Sverige och Danmark, trots deras historiska unionssammanhang. Den påstår inget verkligt januarikrig 1444. Den delar kart-/statsekonomisk grund men har egna styrkor, anslag, fientlighet och sparplatser. Belägring ändrar militär kontroll, inte historiskt startägande.

Kartgrafen har 825 landkanter, 426 land/hav-kontakter och 147 ursprungliga havskanter. Den blandade grannlistan kan inte direkt användas som en armé- eller flottrutt. Flera havszoner har dessutom delar i skilda vatten eller på olika sidor av land. Den komponent-/polygondelade militära grafen har 130 färdnoder utan ändrad kartfil. Regressioner för Röda havet, Italien och hav åtskilda av Skandinavien bevarar fysisk färdbarhet i denna spelapproximation. Raka centrumlinjer för färdtid/ordervisning är fortfarande approximationer.

Endast tio av 44 ägda kustländer har en uppskattad hamnflagga; 128 ägda kustprovinser saknar den. Frånvaro är inte bevis för historisk hamnlöshet. Därför tillåter spelmodellen kustrekrytering med geometrisk havskontakt, utan att hitta på ett verifierat varv eller historisk hamnkapacitet.

Öresunds ändar är två Skåne-märkta proxyceller och Bosporens två västanatoliska proxyceller. De förblir låg-säkerhetsgeografi, inte exakta färdlägen. Inget ogrundat tillträde ges till de 226 olösta landprovinserna. Ingen ny historisk geometri, modern politisk gräns, extern vapengrafik eller porträttresurs har importerats i Fas 3.

## Fas 4 — diplomatiska originalregler

Samtliga A-val är godkända i docs/PHASE4_DECISIONS.md. data/diplomacy.json och docs/PHASE4_MODEL.md redovisar egen spelbalans med låg historisk säkerhet. Neutral relation, tomma startavtal och avsaknad av startkrig är modellval, inte historiska belägg. Dokumenterad union och delad härskare förvandlas inte till en påhittad vasallhierarki.

Gränsmålet använder kartans uppskattade land-/sundsgrannskap, regional oro projicerade centrumavstånd och återskapande det initiala spelägandet. Dessa ger inga nya historiska gränser, juridiska anspråk eller källbelagda diplomatiska regioner. Giftermål är abstrakta nya kronavtal utan fabricerade personer. Historisk rivalitet, religion och handelsintressen utan tilldelning ger ingen poäng. Ingen ny extern faktadatabas, resurs, karta eller koddependency har importerats i Fas 4.

## Fas 5 — egna AI-prioriteringar

Alla tre A-val är godkända 15 oktober 2026 i docs/PHASE5_DECISIONS.md. data/ai.json och docs/PHASE5_MODEL.md redovisar normalmodellens egna trösklar, nyttor och begränsningar. Ingen härskare får en fabricerad historisk personlighet eller nya historiska förmågebetyg. Hemprovins använder en befintlig belagd huvudortsmarkör när möjlig, annars explicit märkt högst utvecklad spelprovins.

AI startar utan obelagda arméer och köper resurser/förband genom samma system som spelaren. Gränsintressen, styrke- och försörjningsbedömningar är spelheuristik; de skapar inga historiska rättsanspråk eller nya ägare på olöst mark. 100-årsutfallet är en modellkörning utan senare fasers teknik/kultur/händelser, inte en prognos över historien. Inga nya externa fakta-, bild-, font-, ljud- eller paketresurser har importerats.

## Fas 6 — begränsat identitetsurval och egna inrikesregler

Alla tre A-val är uttryckligen godkända i docs/PHASE6_DECISIONS.md. docs/PHASE6_HISTORICAL_REVIEW.md skiljer kyrklig/statlig institution, platsbelägg, skriftspråk och befolkning. data/identity.json tilldelar endast katolsk institutionell anknytning till Sverige, påvestyret och Venedig, med egna käll-ID:n och separat säkerhet. Medeltida svensk kyrkoanknytning stöds av Svenska kyrkan, påvens ämbete 1431–1447 av Heliga stolen och Venedigs kyrkliga/statliga sammanhang av de berörda institutionerna. Inga senare patriarkats-/katedraldatum flyttas till 1444.

Samtliga startprovinser behåller religion och kultur null. Primär kultur är också okänd. En domkyrka, ett hov eller ett lagspråk räcker inte för att fylla stora genererade polygoners befolkning. Det finns ingen automatisk överföring från ägare till befolkningsfält och ingen nackdel av okänt. Religions-/kulturkatalogens begrepp är en begränsad spelklassning, inte en importerad demografisk databas. Senare betalda missions-/kulturprocesser och explicita statliga spelval märks gameplay och blir inte retroaktiva historiska belägg.

data/interior.json och knowledge.json innehåller egna neutrala startvärden, grupp-/regeringsprofiler, privilegier, oro/uppror, tre teknikspår med 30 steg, sju gemensamma traditionsgrupper och egna profiler för 21 huvudländer. Milstolparnas modellår styr tempo och är inga verifierade globala uppfinningsdatum. Nationella profilskillnader är uttryckligt spelbalans, inga omdömen om folk. Rebellrekrytering minskar modellbefolkningen med den faktiska styrkan; separat historisk befolkningsmätning påstås inte. Återbildning använder befintlig katalog och ursprungligt spelägande, inga nya historiska rättsanspråk.

Endast egna korta faktaparafraser och länkar används. Ingen skyddad källtext, bild, katalogexport eller ny beroenderesurs har importerats. Källornas publicerade texter betecknas inte som fritt licensierade dataset; posten facts-only-reference avser endast faktareferens. Reformationens händelsekedja väntar enligt godkänt val till Fas 7.

## Fas 7 — villkorade historiska ankare

Samtliga tre A-val är godkända i docs/PHASE7_DECISIONS.md. data/events.json ger 64 egna originalhändelser, varav tolv anknyter till ett begränsat historiskt urval. Källposterna anger publicerare, exakt sida och avgränsning: Library of Congress (Mainztryck 1454–1455 och världskartan 1507), Westminster Abbey (Caxton 1476), Robben Island Museum (Dias 1488), Marinha Portuguesa (Calicut 1498), UNESCO Memory of the World (reformationsdokument 1517/1522), Nationaal Archief (oktroj 1602), Royal Museums Greenwich/Cambridge University Library (longitudlagen 1714) och National Railway Museum (Stockton–Darlington 1825).

Årtalen är ankare för öppna möjlighetsfönster, inte påtvingade uppfinningar eller utfall. Kyrkdörrsscenen 1517 används inte som säkert faktum. Reformdebatt, beskydd, textarbete och institutionellt beslut hålls isär. Ingen okänd provinsreligion eller kultur fylls genom en historisk masshändelse. Sjöresor utanför regionen ger endast frågor om nyheter/kunskap, inga uppfunna besittningar, hamnar eller globala spelområden. Järnvägsankaret skapar en forskningsfråga, ingen oimplementerad fysisk järnväg.

Kort egen faktaparafras och referenslänk används; källornas fulla texter, bilder, faksimil, kartor och dataset distribueras inte. All händelseprosa, val och numerisk balans är egna speldata. Handelns värde, grundmängder, efterfrågeindikator och priser är en uttrycklig modell med låg historisk säkerhet; inga historiska handelsleder eller konsumtionsmängder påstås vara belagda. Se docs/PHASE7_MODEL.md.

## Fas 8 — egna versionsmodeller och resurser

De fyra ursprungliga A-valen och båda kompletterande A-valen är uttryckligen godkända; se docs/PHASE8_DECISIONS.md. Ranggränser, republikansk tradition, de tre byggnaderna och slutbalans är egna speldata i balance.civic/balance/ai, inte historiska klassificeringar. Alla provinser börjar utan obelagda byggnader. Härledda bonusar och AI-prioriteringar skapar inga nya historiska startfakta. Äldre sparmigrationer tillför bara redovisade nya systemvärden, inte bortglömda historiska förlopp.

Menyillustrationen är ett nytt genererat original med påhittad geografi, framtaget enligt den godkända bildriktningen. Den är stämningskonst och används inte som kart- eller personkälla. Prompt/metod står i docs/assets/PHASE8_ART.md. Tre egna syntetiserade ljud och deras generator är CC0; ingen sampling, tredjepartsinspelning eller extern font har importerats. Se CREDITS.md. Moddpaket är spelarens egna regelöverlagringar och upphöjs inte till historiskt belägg.

## 10B: egna hushållsantaganden, inga nya historiska tilldelningar

Samtliga tre A-val är uttryckligen godkända i docs/PHASE10B_DECISIONS.md. balance.population är en egen spelmodell med ursprung approved-original-phase10b-household-model och låg historisk säkerhet. Fördelningen 60/20/10/10 procent, produktivitetsvikter, behovskorg, försörjningsgrad, stöd, omställning och rekryteringsandel är balansdata; de beskriver inte belagda historiska yrken, konsumtion, vuxenandelar eller hushållsinkomster.

De tidigare spelberäknade startfolkmängderna bevaras. Alla 226 provinser med okänd folkmängd behåller null och saknar hushållsgrupper. Religion och kultur tilldelas inte från roll, politiskt estånd eller ägare. Senare uttryckliga missions-/kulturutfall märks gameplay på grupperna och blir inte historiska startfakta. Militärövningens modellinvånare får en egen tillförselpost, aldrig historiskt ursprung.

Ingen ny extern källa, demografisk databas, modern politisk geografi, resurs, bild, font, ljud eller koddependency har importerats i denna fas. Befintliga käll- och licensbegränsningar kvarstår. Separat bevarad version 1 används för äldre kampanjer; inga förlorade demografiska förlopp hittas på vid filimport. Se docs/PHASE10B_MODEL.md och fasrapporten för modellen respektive faktisk kontroll.

## 10C: egen marknadsmodell

Samtliga tre A-val är uttryckligen godkända. balance.market med källmarkören approved-original-phase10c-market-model är originalbalans med låg historisk säkerhet. Arbetsandelar, baskorg, behov, hushållsanslag, två månaders startlager, prisområden, lagergränser, frakt och deterministisk transportförlust är spelantaganden. Ett prisområdes rutnät påstår inga historiska marknader eller handelsnav. Färd använder befintlig uppskattad topologi och påstår inga historiska leder eller verifierade hamnar.

De tretton varorna och befolkningsidentiteterna bevaras. Ingen ny ägare, folkmängd, kultur, religion eller handelsvara tilldelas olöst mark. Startlager har separat öppningspost och äldre format 8 konverteras inte genom nya påhittade affärer. Ingen ny extern källa, resurs eller dependency har importerats. Reglerna finns i docs/PHASE10C_MODEL.md.

## 10D: egna politiska intressen och institutioner

Godkända A-val 22 oktober 2026. Sex institutionella grupper, normaliserade inflytandevikter, tolv reformer, två nya regeringsformer, projektkostnader, risk och AI-prioriteringar är egen dokumenterad spelmodell, inte historiska omdömen. Underlaget använder redan bokförda civila hushåll, försörjning, verkliga mottagna handelsbetalningar och centralisering. Neutral startlojalitet 50 och basvikter märks som antaganden. Ingen ny historisk befolkning, person, kultur, religion, ägare eller startregering tilldelas. De 226 olösta landprovinserna bevaras.

Ingen ny extern resurs eller dependency har införts. Befintlig originalillustration och lokala ljud används vidare. Modellen och godkännandet finns i docs/PHASE10D_MODEL.md respektive docs/PHASE10D_DECISIONS.md.

## Version 0.5: hov, startrikedom och startarméer

`data/court.json` byggs av `node tools/compile-court.mjs` ur textfilerna i `tools/court/`. Där står 144 kända personer: härskare, regenter, arvingar och valda efterträdare kring 1444, med ungefärliga levnadsår, titel och styrelsesätt för varje rike. Uppgifterna är sammanställda ur allmän historisk kunskap av Claude i december 2026 och är inte kontrollerade post för post mot en publicerad källa. De saknar därför källhänvisning och ska läsas som trovärdiga, inte som belagda. De äldre posterna i `data/rulers.json` har kvar sina källor och går före när båda finns.

79 riken saknar ett känt namn i underlaget. De har fått spelets egna påhittade härskare, och spelet skriver ut att personen är påhittad. Kända personer har alltid förmågan 3/3/3 enligt beslutet i fas 2; bara spelets egna personer har slumpade förmågor. Alla efterföljare som inte står i listorna är påhittade.

`data/wealth.json` höjer eller sänker startutvecklingen i trakter som var rika eller fattiga och ger vissa landskap en känd handelsvara. Det är en grov bedömning med låg säkerhet, märkt så i filen. Startarméerna (ett regemente per fyra landskap, högst åtta) är spelbalans och inga historiska styrketal.

De 21 berättelserna om tronskiften, unionen, kanonen, gruvan och pesten är egen prosa (`tools/stories.py`). Kalmarunionens spelregler utgår från att Kristofer av Bayern var kung i alla tre riken 1444 och att Sverige och Danmark valde var sin kung 1448. Vad som händer i spelet är öppet.
