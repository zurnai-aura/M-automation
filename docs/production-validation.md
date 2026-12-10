# Websiteproductie — echte lokale praktijkproef

Uitgevoerd op 10 december 2026 op de bestaande macOS-werkplek. Dit is een synthetische opdracht voor **Linde & Licht**, een fictieve groenstudio. Geen echte klant, geen omzet en geen verkooptoestemming.

## Resultaat en exacte afbakening

De platformengine heeft met lokale AI-toolacties een werkelijk uitvoerbaar websiteproject gemaakt: vier pagina’s (home, diensten, contact en proefprivacy), lokale CSS/JS/SVG, package.json, bronbestand, compiler, tests, server, taakplan en lokale Git-checkpoints. AI heeft `src/site.json` geschreven; de **vooraf door de ontwikkelaar gebouwde renderer** bepaalt layout, interacties en illustratie. Dit is aantoonbare templateproductie, geen autonoom geschreven volledige softwarestack.

Het meest recente bruikbare project staat lokaal onder `.local/production/projects/9c9d3017-e168-4db0-94e3-a0538fd178e2/revision-4/`. Bekijk de actuele tokengebonden link in `/#production`; eerdere previewtokens vervallen bij een geslaagde revisie. De engine en renderer staan in Git, deze private runtimeprojecten en database niet.

| Gemeten onderdeel | Eerste uitvoerbare versie | Geslaagde revisie |
|---|---:|---:|
| Engine wallclock | 8.205 ms | 7.782 ms |
| Model | qwen3:4b-instruct | qwen3:4b-instruct |
| Modelpogingen in deze run | 1 | 1 |
| Invoertokens | 875 | 1.173 |
| Uitvoertokens | 247 | 280 |
| Gerapporteerde AI-API-kosten | $0 | $0 |
| OS-geïsoleerde build | geslaagd, 54 ms | geslaagd, 53 ms |
| OS-geïsoleerde projecttests | 4 geslaagd, 41 ms | 4 geslaagd, 47 ms |
| Handmatige bronedits tijdens deze run | 0 volgens engine-acties | 0 volgens engine-acties |
| Lokale Git-commit | 33fb2e0 | 435e2ea |

Punten zijn duizendtalscheiding in de tabel. De tijden betreffen engine-uitvoering, niet de bouwtijd van het platform. De instruct-modeldigest was `0edcdef34593eac1aa2be9c7d06c432dcf81945adca5eca2f27662c18f168ba0` (Q4_K_M, ongeveer 2,5 GB). Energie, afschrijving, softwareontwikkeling, browsercontrole en menselijke correctietijd zijn **niet financieel gemeten**. API-kosten van nul betekenen geen nul operationele kosten of positieve marge.

## Mislukkingen horen bij het resultaat

Er waren zes opgeslagen runs tijdens ontwikkeling: twee leverden een uitvoerbaar artifact, drie faalden en één werd door een ontwikkelserverherstart onderbroken. Een onderbroken run wordt bewust niet automatisch hervat. Dit is geen representatieve productiesuccesratio: prompts, model en validatie veranderden tussendoor.

- De strikte gratis OpenRouter-poging kreeg privacy-404. Geen ruimere bewaartoestemming of betaald gebruik geactiveerd.
- `qwen3:4b` verbruikte in drie lokale generaties telkens de bestaande limiet van 800 uitvoertokens zonder volledige toolactie. Twee runs stopten veilig. De instruct-variant loste dit op zonder de limiet te verhogen.
- De eerste geslaagde versie bevatte een verzonnen belofte van levering binnen “48 uur”. De browserreview ontdekte dit; de aanvankelijke bronchecks waren onvoldoende. Nieuwe validatie weigert cijfers/prijzen/gratisbeloftes/garantietermen in gegenereerde commerciële tekst. Dit is een beperkte heuristiek, geen bewijs dat alle claims waar zijn.
- Eén revisierun werd vervolgens terecht geweigerd omdat het model de belofte behield, ook na een herstelpoging. Gerichte veldfouten en expliciet verwijderen van oude onbevestigde claims maakten de volgende revisie bruikbaar.
- De CSP van de eerste preview blokkeerde het submit-event al vóór lokale formuliervalidatie. Hersteld met lokale form-eventtoestemming; `form-action 'none'` en `connect-src 'none'` blijven netwerkverzending blokkeren.

Over de acht providerpogingen: één bekende cloudweigering en zeven lokale generaties. De zeven volledige lokale responses rapporteerden samen **7.830 invoer- en 3.471 uitvoertokens**, $0 API-kosten. Dit is inclusief mislukte output. Er is niet handmatig in het gegenereerde site.json gecorrigeerd om de proef te laten slagen; de menselijke engineering veranderde wel prompt, modelkeuze, validatie en previewbeleid. Die ontwikkelinterventies maken dit nog geen onbegeleid productiesysteem.

## Browsercontrole en revisiekwaliteit

Werkelijk in de browser gecontroleerd, buiten de productie-agent:

- Desktopweergave op 1.280 px: consistente groene/zandkleurige vormgeving, goed leesbare hero, originele tuinillustratie, zichtbare fictief-/conceptvermelding; geen horizontale overflow op de bekeken pagina.
- Mobiel op 390 px: contactpagina past binnen de viewport (documentbreedte 390), menu opent met juiste aria-expanded en geeft navigatie weer. Geen claim dat alle browsers, schermen of assistieve technologieën zijn getest.
- FAQ opent; CTA navigeert naar contact; formulier toont bij lege invoer een fout en focust het ongeldige veld. Met uitsluitend `test@example.invalid` en fictieve inhoud verschijnt een lokale samenvatting en de expliciete melding dat niets is verzonden.
- Geen console-errors tijdens de gecontroleerde revisie en productiebediening.
- Revisie wijzigde CTA van “Ontdek je tuinplan” naar “Plan een kennismaking” en herschreef de FAQ over de kennismaking. De onbevestigde termijn verdween. **De gevraagde kortere intro werd niet uitgevoerd**: beide versies tellen 48 tekens. Vrije feedback is dus nog niet volledig betrouwbaar afgedekt; de eigenaar moet dit beoordelen. Volgende verbetering: expliciete meetbare revisiecriteria in plaats van alleen vrije tekst.

Ontwerpbeoordeling door deze ontwikkelassistent: bruikbaar professioneel prototype binnen één vooraf ontworpen stijl. Geen onafhankelijke klantbeoordeling, Lighthouse-/WCAG-certificering of objectieve designscore. De engine heeft zelf nog geen browsertool: `browserVerification` blijft terecht pending. Browsercontrole van de assistent is niet stilzwijgend als engine-autonomie geboekt.

## Verwachting van een betalende klant

Voor een intern voorbeeld of afgebakend concept is dit nuttig. Voor een volledig betaalde bedrijfswebsite ontbreken echte bedrijfscontent/beeldrechten, werkende toegestane contactafhandeling, juridische verwerkingstekst, hosting/domein, backup/onderhoud, brede browser-/toegankelijkheidscontrole en aantoonbaar betrouwbare verwerking van alle revisie-eisen. Een unieke vrije redesign of software-app wordt nog niet automatisch geproduceerd.

Daarom: **geen commerciële lancering goedgekeurd** en geen definitieve oplevering door de eigenaar goedgekeurd. De bronexport blijft achter die review. Acquisitieonderzoek, behoeftevalidatie en conceptvoorbereiding mogen parallel blijven doorgaan; verkoop uitsluitend na een dienstspecifieke productiepoort en expliciete lanceringstoestemming.

## Database en softwarechecks

Nieuwe database: loopback 27018, verplichte TLS, SCRAM-SHA-256, aparte app-/owneraccounts, readWrite op één database. Bestaande 21 CRM-dossiers behouden. Werkelijk geverifieerd: anoniem lezen geweigerd, appbeheerrechten geweigerd, certificaat geverifieerd en versleutelde migratiebackup succesvol hersteld naar/verwijderd uit één tijdelijke collectie. Certificaat verloopt 10 december 2027. Oude instance/kopie op 27017 is niet aangepast en blijft een expliciet beveiligingsrestpunt.

De geautomatiseerde productietests gebruiken duidelijk gemarkeerde fixtures en bewijzen grenzen, geen echte AI-kwaliteit. De bovengenoemde runtimeproeven gebruikten echte lokale inferentie. Reproduceerbare checks: `npm test`, `npm run test:mongo`, `npm run db:verify`, `npm run build`. Zie [setup en bedreigingsgrenzen](production-engine.md) en [databasebeheer](secure-database.md).
