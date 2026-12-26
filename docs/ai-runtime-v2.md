# Universal AI Runtime — incrementeel fundament

## Bedoeling en huidige uitvoerbare scope

De AI-infrastructuur is geen systeem dat alleen gratis modellen probeert. OpenRouter is de cloudgateway, Ollama een aanvullende lokale provider. De gedeelde runtime heeft nu taakclassificatie, versiegebonden beleidsgoedkeuring, model-/endpointdiscovery, routing, persistente financiële reserveringen, toolregistratie, begrensde uitvoeringslussen en een maatwerkwebsiteworkflow met eigen platform-browser-QA.

Dit is een eerste verticale uitbreiding. Het is geen volledige autonome onderneming, algemene ontwikkel-VM of negen-agentenorganisatie. Gegenereerde **clientcode** draait uitsluitend in een aparte Chromium-context met Chromium-sandbox, CSP en een request-allowlist voor het eigen previewpad. Gegenereerde Node-/shellcode wordt niet uitgevoerd. Parser en statische build zijn vertrouwde vaste programma’s onder de bestaande macOS-beperkingen. Er worden geen dependencies in modelprojecten geïnstalleerd; een toekomstige container/VM-runner is vereist vóór vrije servercode, installaties of ruimere terminalacties.

De bestaande snelle templateworkflow en de conservatieve Sales-pilot blijven werken. Hun oude beperkingen zijn geen universele runtimepolicy meer. `AI_FREE_ONLY` is een legacyveld en verleent of ontneemt geen nieuwe runtimebetaalrechten. Gebruik `/#infrastructure` voor het nieuwe beleid; betaalrechten volgen nooit enkel een environment-toggle.

## Privacy en toestemming

Iedere taak heeft een expliciete privacyklasse en dataclass:

| Privacy | Toegestane werking |
|---|---|
| Standard | Synthetische of publieke niet-gevoelige inhoud; standaard deny + ZDR. Afwijking alleen met specifieke endpointtags, providerbeleid, reviewdatum en expliciete bewaartoestemming in het goedgekeurde beleid. |
| Confidential | Geen stilzwijgende terugval naar Standard. Alleen expliciet goedgekeurde cloud-endpoints met vastgelegde safeguards; deze eerste release houdt deny + ZDR aan. Lokaal blijft mogelijk. Geen claim dat een providercontract automatisch is gecontroleerd. |
| Local only | Geen taakinhoud naar OpenRouter. Alleen geïnstalleerde lokale modellen. Publieke catalogusmetadata kunnen worden opgevraagd; dat bevat geen taakinhoud. |

Onbekende classificaties worden geweigerd. Bekende API-sleutel/DB-password, URI’s met credentials, bearer tokens en herkenbare sleutelpatronen worden afgewezen. Deze scanner is aanvullend en geen algemene DLP-garantie. De benchmarkworkflow accepteert uitsluitend de drie synthetische briefs en krijgt geen CRM- of willekeurige bestandencontext.

Een policy is eerst een concept. Goedkeuring bindt aan de hash van de exacte inhoud, inclusief privacy, providerreviews, toolrechten, modellen en budgets. Een beschadigde/gewijzigde policy wordt geweigerd. De huidige lokaal geactiveerde benchmarkpolicy staat alleen Ollama en nul API-uitgaven toe. Betaald cloudgebruik blijft uit tot een afzonderlijke concrete eigenaargoedkeuring.

## Financiële grens

Bedragen zijn **hele micro-USD**, geen EUR-omzet. 1 USD = 1.000.000 micro-USD. Er zijn plafonds voor all-time totaal, UTC-dag, UTC-maand, uitvoering, automation en project. Voor betaald gebruik moeten alle algemene plafonds positief zijn én expliciete project-/automationbudgetten bestaan.

Vóór iedere modelaanvraag wordt de reservering persistent geboekt, in dezelfde geserialiseerde mutatie als de budgetcontrole. MongoDB bewaart nu ook lege objecten exact. Een compare-and-swap-revisie voorkomt dat een tweede verouderde API-writer de snapshot en reserveringen overschrijft. Bij conflict faalt de writer; dit is geen multi-workerframework dat conflicten automatisch oplost. Draai nog steeds één API.

De reservering is bewust conservatief: volledige endpointcontext tegen het hoogste relevante input/cachetarief, plus maximaal toegestane output en requestkosten. De kleinere schatting gebruikt een gelabelde tokenheuristiek. Een prijs uit de algemene modelcatalogus is niet voldoende: de runtime haalt endpointprijzen op, bindt aan één endpointtag, zet geen providerfallback aan en geeft `max_price` mee in **USD per miljoen tokens**. Hosted tools, plugins, search en media worden niet meegezonden. Onbekende extra kostendimensies blokkeren uitvoering. De enige uitzondering voor beeldinvoer is de lokale screenshotbeoordeling hieronder. Audio en video zijn alleen zichtbaar in de catalogus.

Actuals komen uit de providerresponse. Ongebruikte reservering wordt vrijgegeven; werkelijk hogere kosten worden niet afgeknipt maar geboekt en activeren een noodstop. Bij onzekere cloudkosten blijft de reservering staan en stopt uitvoering. Hervatten vereist reconciliatie; automatische reconciliatie vereist de exacte bij dispatch vastgelegde generationreferentie en geverifieerde providermetadata. Een timeout zonder traceerbare referentie wordt niet automatisch als gratis verwerkt. Model- of prijsplafonds zijn geen garantie tegen een foutieve providerfactuur; overruncontrole signaleert en stopt verdere aanvragen.

Lokale inferentie heeft nul API-prijs, maar gebruikt stroom, hardware en tijd. Menselijke engineering is geen gemeten nul. Budget- en uitgavenregistratie blijven gescheiden van de echte EUR-inkomstenadministratie.

## Router en mogelijkheden

Catalogusdiscovery vraagt alle modaliteiten, prijzen, contextgrenzen en ondersteunde parameters op. Lokale modellen komen uit de geïnstalleerde Ollama-manifesten; de architectuur veronderstelt geen specifiek model-ID. De lokale uitvoercontext wordt voor deze runner begrensd. Er wordt nooit automatisch een nieuw model gedownload.

Routing filtert eerst op taakcategorie, tekst/toolcapaciteiten, context, privacy, goedgekeurde gateway/endpoint en budget. Eigenaarsvoorkeuren en waargenomen functionele benchmarkuitkomsten gaan vóór neutrale capabilityheuristieken. Kosten zijn een haalbaarheidsgrens, geen standaard goedkoopste-eerstsortering. Een modelnaam/contextgrootte bewijst geen programmeer- of ontwerpkwaliteit. Onbekende kwaliteit wordt als onbekend weergegeven; een geslaagde functionele browsercheck is geen esthetisch kwaliteitsbewijs.

Escalatie kan een ander toegelaten model proberen; bekende niet-factureerbare cloudweigering kan alleen indien toegestaan naar lokaal terugvallen. Geen fallback bij onzekere cloudkosten. Benchmarkvergelijkingen moeten gateway/model vastzetten en fallback uitschakelen om resultaten niet met een ander model te verwarren.

## Werkelijke uitvoering en browser-QA

De herbruikbare engine registreert workflows en tools met begrensde definities, taakcontext, afhankelijkheidsplan, events en checkpoints. Een model kan alleen aan de taak toegekende, door beleid toegestane tools aanroepen. `write_files` schrijft uitsluitend drie gevalideerde bestandsnamen binnen één projectrevisie. Geen toegang tot secrets, eigenaarbeleid, DB-beheer, mail of willekeurige terminal via de modeltools.

De eerste nieuwe workflow produceert eigen HTML/CSS/JavaScript voor restaurant, bouwbedrijf en dienstverlener. Geen vaste renderer bepaalt die layout. Een vaste build kopieert de gevalideerde bronnen; Node `--check` parseert JavaScript zonder het uit te voeren. Daarna start **de platformcode zelf** Playwright/Chromium, met schone context en geschoonde subprocess-environment. Alleen requests binnen het eigen previewpad zijn toegestaan; contact is lokaal en niet-bindend.

QA controleert exacte briefingheadline, secties, ankers, foutafhandeling en geldige fictieve contactinvoer, de onafhankelijke offerteformule, mobiel menu, overflow, inputlabels, alt-attributen en browsererrors. Het bewaart echte desktop-/mobiele screenshots en timing. Fouten gaan terug naar de ontwikkelloop. Er is nog geen volledige toegankelijkheidsaudit, Lighthouse-score, backendtest of universele revisieinterpretatie. De revisies hebben expliciete titels en formuleparameters die de onafhankelijke checker kan vergelijken.

Een bruikbaar artifact blijft awaiting-review. Export vereist eigenaargoedkeuring van de exacte bestandshashes. Een revisie trekt eerdere goedkeuring in. Een intern goedgekeurd artifact is **geen** commerciële servicelancering, contract, hostingpublicatie of verzendtoestemming.

## Setup en checks

```sh
npm install
# Eenmalig, op deze lokale werkplek; officiële Chromium-download, geen betaald product:
PLAYWRIGHT_BROWSERS_PATH="$PWD/.local/browsers" npx playwright install chromium
# Start beveiligde database + aparte lokale Ollama volgens de bestaande documenten.
npm run dev
node scripts/benchmark-production-v2.mjs --approve-local-only
```

De benchmark-CLI mag alleen een lokale nulbudgetpolicy activeren; hij kan geen betaald of cloudbewaartoestemmingsbeleid goedkeuren. Daarna zijn routinecalls binnen dat beleid mogelijk zonder afzonderlijke toestemmingsvragen. Voor een afzonderlijke proef: `--one=restaurant`.

Checks: `npm test`, `npm run test:mongo`, `node --test apps/api/test/browser.integration.js`, `npm run db:verify`, `npm run build`. Browserintegratietest gebruikt expliciete fixtures en bewijst werking van de checker, niet modelkwaliteit. Praktijkbenchmarks gebruiken echte lokale modelresponses en blijven apart gerapporteerd.

Bronnen: [OpenRouter modelmetadata](https://openrouter.ai/docs/api/api-reference/models/get-models), [providerselectie, privacy en prijsplafonds](https://openrouter.ai/docs/guides/routing/provider-selection), [generationmetadata voor reconciliatie](https://openrouter.ai/docs/api/api-reference/generations/get-generation), [Playwright browserisolatie](https://playwright.dev/docs/browser-contexts), [Chromium-sandbox](https://chromium.googlesource.com/chromium/src/+/main/docs/design/sandbox.md).

## Eigenaarsleutel en private vertrouwensgrens

Bij API-start wordt `.local/owner-auth/key` aangemaakt met 0600-rechten in een private map. Alleen beleidsgoedkeuring en definitieve artifactreview vereisen deze sleutel; routine-uitvoering binnen het goedgekeurde beleid vraagt geen individuele toestemming. De UI houdt een ingevoerde sleutel alleen in het componentgeheugen en stuurt hem uitsluitend als autorisatieheader naar deze lokale app. Kopieer hem lokaal; stuur hem nooit naar een chat, model, Git of klant. De lokale benchmark-CLI leest de sleutel zonder hem te tonen en kan uitsluitend een lokaal nulbudgetbeleid activeren.

Dit is geen volledige login/rollen-implementatie voor internetgebruik. De overige dashboard-API’s blijven binnen de bestaande vertrouwde desktop-/loopbackgrens. Een proces met toegang tot dezelfde gebruikersbestanden kan ook de sleutel/.env lezen; een gecompromitteerde host valt niet onder deze bescherming. Publiceer of tunnel de API niet. `node scripts/verify-owner-auth.mjs` controleert de goedkeuringspoort zonder beleid te veranderen.

Een mechanische stap in de statische build kan gewone inline stijldeclaraties naar eigen externe CSS-klassen verplaatsen. Dit verandert geen vooraf bepaalde layout en voert geen gegenereerde JS uit. Onveilige/malforme stijlen, scriptinjectie en externe resources blijven geweigerd; de browser ziet de strengere CSP-conforme output. Deze automatische bronverwerking wordt in de builduitvoer geteld.

Voor de betaalde vergelijking: `node scripts/prepare-paid-benchmark.mjs` leest uitsluitend publieke model-/endpointmetadata en schrijft een **niet goedgekeurd** voorstel. `node scripts/run-paid-benchmark.mjs` blokkeert vóór inferentie zolang exact dat beleid niet actief en door de eigenaar goedgekeurd is. Het voorstel gebruikt vaste vergelijkingsmodellen, project-ID’s en maximaal 24 modelaanvragen; die modelspecificatie is benchmarkconfiguratie, geen architectuurbeperking. $10 is een API-kostenplafond, geen top-up, verwachte factuur, hardwarebudget of euro-omzet. De strikte no-data-collection/ZDR-instellingen blijven in dit voorstel behouden.

## Lokale visuele beoordeling

Gebruik een lokaal Ollama-model met vision-capaciteit (getest met `qwen3-vl:4b-instruct`), Chromium en een goedgekeurd beleid voor lokale vision-aanroepen. In de ontwerpworkflow staat de beoordeling standaard aangevinkt. Kies bij een eerder gecontroleerd ontwerp **Beoordeel en verbeter ontwerp** voor een nieuwe revisie. Dit werkt voor synthetische projecten van het type `design`.

Via `POST /api/ai/runtime/design` geef je naast een unieke `requestId` een nieuwe `brief` met op het hoogste niveau `visualReview: true`, of alleen `reviewProjectId` voor een bestaand ontwerp. Reserveer binnen de bestaande limieten maximaal twee extra modelstappen voor een detail en drie voor een conceptvergelijking. Zonder geschikt lokaal model of bij ongeldige uitvoer stopt de beoordeling. Er is geen cloudfallback.

1. De browser test de basisversie en combineert de desktop- en mobiele screenshots lokaal.
2. Het model kiest één experiment uit zes vaste CSS-ingrepen voor knop, witruimte, diensten, titel of typografische hiërarchie. Het krijgt geen gereedschappen of schrijfrechten.
3. De engine bouwt en test opnieuw. Bij gewijzigde beelden en geslaagde controles vergelijkt het model de versies in willekeurige volgorde. Voor de hoofdknop krijgt het uitsneden en gemeten afmetingen.
4. Alleen bij expliciete voorkeur voor de variant blijft de wijziging staan. Anders herstelt de engine de CSS en test opnieuw. De gekozen versie wacht op eigenaarscontrole.

Bekijk `qa.visualReview` in de projectgegevens. De beelden blijven lokaal in de QA-map van de revisie. De modeltekst is een hypothese. Controleer uitspraken over leesbaarheid, contrast en merkuitstraling zelf.

### Twee concepten vergelijken

Kies in AI-infrastructuur bij de lokale beeldcontrole **Twee ontwerpconcepten vergelijken**. Voor een bestaand geverifieerd ontwerp gebruik je **Vergelijk met een nieuw concept**. Via dezelfde ontwerproute geeft `compareConcepts: true` voorrang aan conceptvergelijking boven een detailcorrectie. Voor een nieuwe briefing zijn de volgende velden binnen `brief` optioneel.

- `palette` fixeert het palet op `ink`, `moss`, `clay`, `blush` of `cobalt`. Zonder keuze bepaalt de eerste versie het palet voor beide ontwerpen.
- `position` beperkt een aanwezige foto tot naast de tekst (`beside`) of over de breedte onder de tekst (`wide`) op desktop. Bij een ontwerp zonder foto wisselt de engine tussen een gecentreerde en een tweedelige kop.

De eerste lokale beeldoproep kiest een andere compositie en dienstenindeling, met keuzevrijheid voor typografie, vorm, sectievolgorde en knoppen. De engine bouwt HTML en CSS opnieuw met bestaande teksten en hetzelfde beeld. Eerdere detailcorrecties in de CSS kunnen daarbij vervallen. Chromium mag één ronde gemeten correcties uitvoeren. Chromium meet de drie dienstblokken op de desktopweergave en controleert of ze naast of onder elkaar staan. De engine combineert uitsneden van de diensten en de volledige desktop- en mobiele weergaven. Het lokale model ziet de ontwerpen twee keer, met de posities A en B omgewisseld. Het krijgt de gemeten indeling niet te zien.

Het alternatief blijft alleen staan als het beide keren wint en beide classificaties met de browser overeenkomen. Bij een onduidelijke meting, een mislukte technische test of een ontbrekende derde stap kan het alternatief niet winnen. De metingen en omgekeerde beoordeling staan in `qa.visualReview.comparison` onder `layouts` en `reverse`. De volgorde in `layouts` geldt voor de eerste beoordeling. `consistent` controleert de voorkeur, `layoutVerified` de herkenning. Twee gelijke voorkeuren zijn geen onafhankelijke bevestiging van ontwerpkwaliteit.

Bij een geslaagde technische vergelijking kun je de twee screenshots vanuit het project openen. De lokale previewserver accepteert daarvoor alleen de actuele private previewlink en de bestanden `before.jpg` en `candidate.jpg`. Een volgende revisie vervangt de previewlink. Controleer zelf de briefing, tekst en beeldkeuze vóór goedkeuring.

## Vrije HTML en CSS

Kies in AI-infrastructuur bij **Website uit een briefing** de ontwerpmethode **Vrije HTML en CSS**. Vul een fictieve bedrijfsnaam, sector, hoofdtitel, drie diensten en art direction in. Je kunt eigen tekst en een lokaal beeld opgeven. Schrijf expliciet hoe de informatie en het beeld op de pagina moeten staan. Controleer de tekst op feiten, taal en commerciële claims.

Via `POST /api/ai/runtime/design` stuur je `freeDesign: true`, een unieke `requestId`, `brief`, optioneel `image` (`architecture`, `floral` of `none`) en `visualReview: true` voor beeldkritiek. De vaste paletten, fotoposities en conceptvergelijking horen bij de componentenmodus. Een vrije briefing geeft de stijl in woorden op.

Het lokale model schrijft eerst HTML voor de inhoud van de pagina en daarna een eigen stylesheet op basis van die HTML. Het kiest zelf de structuur, classes en CSS. De engine voegt documentmetadata, lokale menubediening, een testformulier en eventuele foto toe. De bronbestanden staan in de privérevisie onder `src`. Deze route gebruikt geen `design.json` of `system.css`. De engine bewaakt de overgenomen teksten, normaliseert herkenbare koppen en koppelt de bediening aan de gegenereerde pagina. Het formulier verstuurt niets.

Chromium controleert onder meer de hoofdtitel, interne links, het formulier, het mobiele menu, de aanwezigheid van de aangeleverde tekst en de indeling op 320, 390, 820 en 1440 pixels. De engine kan meetbare problemen met tekstgrootte en contrast op effen achtergronden via gerichte CSS herstellen en testen. Overige fouten gaan binnen de bestaande staplimiet terug naar het model. De optionele lokale beeldkritiek gebruikt één extra modelstap en is adviserend. Bij een opgebruikt stappenbudget verschijnt een melding. Deze modus heeft geen automatische A/B-keuze.

De reproduceerbare test gebruikt de actieve lokale policy, telt mee voor het dagbudget en maakt echte lokale testprojecten aan. Start de API en lokale modellen volgens de bestaande instructies. Kies één of meer namen.

```sh
node scripts/benchmark-free-design.mjs Kader Tijm Spaak
```

Houd vier stappen per project beschikbaar bij de ingebruikname. De tests zijn geen volledige toegankelijkheidsaudit. De controle op prijstaal en gelekte ontwerpinstructies is een beperkte tekstfilter. Publicatie en levering blijven afhankelijk van controle door de eigenaar.

Gebruik **Opnieuw testen en herstellen zonder AI** voor een nieuwe lokale revisie van een gecontroleerd vrij ontwerp. Dezelfde ontwerproute accepteert hiervoor `reviewProjectId` en een nieuwe `requestId`. De engine controleert de bronhash, bouwt opnieuw en meet ook titelwoorden die op kleine schermen over meerdere regels breken. Bij een mislukte afwerking van een eerste concept is via de API herstel mogelijk als de laatste onafhankelijke controle is geslaagd, de bestanden compleet zijn en de lokale interactiecode nog overeenkomt. De hercontrole verbruikt geen modelaanroep. De nieuwe revisie heeft eigen screenshots en moet apart worden goedgekeurd.
