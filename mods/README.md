# Lokala JSON-överlagringar

Importera ett paket från **Huvudmeny → Ny kampanj → Importera moddpaket**. `reserve-example.json` är ett litet fungerande exempel. Ett paket ändrar regler inför en ny kampanj; det skriver inte över projektets grunddata. Den sammanslagna konfigurationen valideras med samma Zod-scheman och referenskontroller som grundspelet.

Formatet är `{"format":"saecula-mod","version":1,"id":"eget-paket","name":"Mitt paket","overlays":{"ai.json":{"reserveMonths":6}}}`. Objekt läggs ovanpå befintliga objekt, medan arrayer ersätts helt. Tillåtna filer: `balance.json`, `military.json`, `diplomacy.json`, `ai.json`, `interior.json`, `knowledge.json`, `identity.json`, `events.json`. Befintliga språknycklar används; nya oöversatta nycklar avvisas. Varukatalogens ID:n behålls eftersom startgenereringen använder dem. Länder, härskare, språkfiler och fysisk karta ändras inte av paket i denna version.

Sparfilen innehåller kampanjens faktiska regler, deras fingeravtryck och paketnamn. Vid import kontrolleras reglerna och världens samtliga invariants innan det öppna spelet ersätts. Paketet behövs därför inte separat när en sådan sparfil laddas. Ett annat regelsystem får ett annat fingeravtryck. Ingen JavaScript, kodhämtning, filåtkomst eller automatisk nätverkshämtning finns i paketformatet. Källänkar måste använda http/https och öppnas bara när spelaren själv väljer dem.

Ett schemafel eller en bruten referens innebär att paketet måste rättas. Kopiera exemplet och börja med en liten ändring. Alla egna balans- och historikändringar är paketförfattarens ansvar; ett importerat värde blir inte ett nytt historiskt belägg.
