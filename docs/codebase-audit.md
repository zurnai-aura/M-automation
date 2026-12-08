# Code-audit voor de bredere productrichting

8 december 2026; beoordeling van de bestaande werkende basis en afbakening van deze wijziging.

| Onderdeel                  | Bestaande situatie                                                           | Besluit                                                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Vue 3/Vite                 | Werkende responsive surveyweergaven, API-client, grafiek en tabel            | Hergebruiken; portfolio als afzonderlijke startpagina/component. Survey-demo bereikbaar houden.                                   |
| Express                    | Centrale JSON-fouten, request-ID, bodylimiet en lokale origin-/hostgrenzen   | Hergebruiken voor nieuwe routes; geen publieke deployment claimen zonder authenticatie.                                           |
| Store                      | Promisequeue met memory of atomair MongoDB-snapshot                          | Bruikbaar voor lokale proef; voeg portfolio niet-destructief toe. Geen multi-process/tenant-schaalbaarheid.                       |
| Database                   | Initiële survey-/betalingsschemas, beperkte snapshotpersistente workflow     | Behouden; nieuwe echte records apart in portfolio. Normalisatie/owner scoping is volgende migratie, niet reeds opgelost.          |
| Surveyengine               | `createEngine` noemt platforms, mockmodus en surveyvelden expliciet          | Behandel als één module achter een nieuwe generieke lokale uitvoerder, geen generieke businessengine claimen.                     |
| Scheduler                  | Process-local setInterval, overlapblokkade en opt-in                         | Behouden voor surveyproef; zakelijke jobs hebben later duurzame queue en scoped approvals nodig.                                  |
| Geld                       | Fictieve EUR-surveybedragen en pending/paid, geen operationele kostentelling | Niet hergebruiken als echte omzet. Voeg apart append-only cashgrootboek, refunds/correcties en tijdswaarde toe.                   |
| Discovery                  | Alleen vaste mockfixtures; geen marktvraagonderzoek                          | Marktonderzoek nu in bronrapporten; portfolio legt bewijs vast. Autonome online discovery blijft volgende fase.                   |
| API/AI-usage               | Nul, geen OpenAI-requests of werkende tokenkostenmeter                       | Zo houden tot gemeten behoefte. Nieuwe local-only modules hebben aantoonbaar nul directe providerkosten, niet nul arbeid/energie. |
| Grote App.vue / stylesheet | Samengestelde surveyviews binnen één bestand                                 | Nieuwe portfoliofunctionaliteit in eigen component; latere viewsplitsing alleen bij verdere wijziging. Geen totaalrewrite.        |
| Tests                      | 12 domain-/HTTP-tests en aparte echte MongoDB-test                           | Bestaande regressiechecks behouden; nieuwe domeingrenzen en migratiepersistente portfolio-items gericht testen.                   |

## Belangrijkste technische risico's

1. **Snapshotgrootte en één proces.** Logs begrensd, maar geld-/tijd-/bewijsrecords groeien. Geen open multi-tenant server of onbeperkte historische ingesten op deze opslag publiceren. Normalisatie en retentie/export vóór opschalen.
2. **Handmatige bron is geen bankbewijs.** `confirmed` betekent door gebruiker bevestigd. Volledigheid, btw-behandeling en dubbele representatie van factuur versus payout vergen reconciliatie.
3. **Voorwaarden en bevoegdheden zijn domeinspecifiek.** Een surveyadaptercontract is niet geschikt voor klantmonitors, facturen of commerciële dataproducten.
4. **Lokale CSV-check heeft beperkte betekenis.** Geen netwerkcontrole, volledige Merchant-validatie of omzetoptimalisatie. Onbekende kolomprofielen en structured-title-feeds vragen een ander profiel, niet automatisch afkeuren als universele regel.
5. **Machineadvies is nog geen autonome onderneming.** We kunnen lokale regels evalueren en begrensde taken uitvoeren; klanten, betaalwijze, acquisitie, rechtsgrond en volledige kostendekking moeten nog worden gevalideerd.
