# Modulaire inkomstenarchitectuur

Bijgewerkt 8 december 2026. De bestaande Vue/Vite + Express + MongoDB-basis blijft werken. Nieuwe businessmodules hangen niet af van surveyvelden of surveyresultaten.

```text
Vue: Inkomstenportfolio                          Vue: Survey demo
  ├─ experimenten / bewijs / lokale beleidsregels   └─ bestaande mockviews
  ├─ financieel grootboek / tijd
  └─ productfeed-auditrapport
                ↓ Express / centrale validatie en fouten
     Business Validation + Risk Policy → gedeelde lokale module-uitvoerder
                ↓                          ├─ feed-audit
      gedeelde snapshotstore               ├─ portfolio-review
      ├─ portfolio (echte handmatige data)  └─ survey-discovery → oude surveyengine
      └─ surveys (fictieve demodata)
```

## Zeven onderscheiden verantwoordelijkheden

| Verantwoordelijkheid         | Domein en contract                                                          | Nu aanwezig                                                                                                 | Volgende grens                                                                                                              |
| ---------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Opportunity Discovery Engine | Kansen plus bron, tijdstip, rechten, doelgroep en bewijsniveau opleveren    | Handmatige evidence-route, researchrapporten en hypotheseregister; surveys alleen mock-discovery            | Officiële bronadapters zoals TED, checkpoints/licentie en signal-deduplicatie. Geen automatische webzoeker nu.              |
| Business Validation Engine   | Hypothese, proef, termijn, betaalbewijs en unit economics vergelijken       | Pure `evaluateExperiment`/`portfolioSummary`; reviewtermijn, overspend en conservatieve schaalreview        | Conversiefunnel, retentie/cohorten, volledigheidscontrole en portfolio-besluitprotocol. Geen voorspellende kanspercentages. |
| Automation Engine            | Geregistreerde module met afgebakende input uitvoeren, monitoren, begrenzen | Generieke module registry/runner, toggles, overlapblokkade, 60 starts/uur, metadata-runlog en surveywrapper | Durable jobs, idempotency per side effect, retry/backoff, token-/kostenreservering.                                         |
| Revenue Management           | Ontvangen bedragen, pending, refunds en bewijsreferenties                   | Apart handmatig EUR-cashgrootboek, unieke transactiereferenties, pendingbevestiging, append-only correcties | Providerwebhooks, ondertekende events, payoutreconciliatie en factuurkoppeling zonder dubbeltelling.                        |
| Cost Management              | Werkelijke kosten, refunds en geplande kostenbevoegdheid                    | Expenses/expense refunds, experimentbudget, historische overspend zichtbaar, tijdswaardering apart          | Gedeelde overhead, per-task reserveringen en werkelijk API-/tokenverbruik. Nul betaalde calls nu.                           |
| Performance Analytics        | Maand/cumulatief, actieve tijd, kasbijdrage en economische bijdrage         | Brussels-kalendermaand, operationele kasbijdrage, tijdswaardering, ambitie-indicatoren                      | Volledige nettowinst, MRR/churn/CAC/LTV/retentie/capaciteit alleen op passende echte data.                                  |
| Risk Management              | Rechten, dataclassificatie, scopes, budget, approvals en kill switch        | Alleen geregistreerde local/zero-provider-cost modules; stop/paused/overspend; CSV-consent en runlogs       | Actiespecifieke approval-tokens met vervaldatum en intrekking, secrets/tenantisolatie, externe scopes/SSRF.                 |

Deze scheiding is bewust klein: enkele services en modulecontracten, geen zeven microservices. Regels zijn deterministisch en worden getest. Een toekomstige AI kan voorstellen doen, maar mag geen vraagbewijs, klantuitkomst, boeking of toestemming verzinnen.

## Modulecontract en autonomie

Een module bevat `id`, naam, optioneel `experimentId`, `execution`, `estimatedCostCents` en `run({ input, store })`. De server registreert uitsluitend vertrouwde implementaties; de browser kan geen eigen JavaScript of descriptor injecteren. De runner weigert elke descriptor die niet `local` én nul geschatte providerkosten heeft. Dit is een beleidscontrole op bekende code, geen OS-sandbox voor willekeurige plugins.

Vóór een run: bestaande module, geen overlap, globale uurquota, module ingeschakeld, experiment niet paused/stopped en geen geregistreerde overspend. Daarna alleen uitvoeringsmetadata opslaan. CSV-inhoud en productwaarden gaan niet naar het runlog. Fouten krijgen een failed-record; geen ruwe foutpayload of credentials. De oorspronkelijke surveyroute en scheduler respecteren eveneens de portfolio-disable/stop/budgetgrens.

Risicovolle of betaalde taken worden in deze release niet automatisch goedgekeurd: ze zijn volledig geblokkeerd. Een budget in het formulier wijzigt alleen de lokale beleidsregel, verplaatst geen geld en verleent geen externe bevoegdheid. Toekomstige approvals moeten concreet actie, data, ontvanger, kostenmaximum, frequentie, duur en intrekking vastleggen, inclusief controle direct vóór de side effect.

Stop-/schaalsuggesties wijzigen de bedrijfsfase niet automatisch. Een lokale read-only run die al begonnen is, kan nog afronden; er is nog geen preëmptieve jobannulering. Door kostenbevoegdheid te beperken tot nul wordt geen betaalde racecondition als opgelost voorgesteld.

## Twee gescheiden geldwerelden

De oude `opportunities`/`payments` blijven sample-surveyrecords. Het echte portfolio onder `state.portfolio` start met een leeg `entries`-array. Surveyvoltooiingen boeken nooit omzet naar het portfolio. `/workspace` retourneert alleen de surveywereld; `/portfolio` de zakelijke wereld.

Echte bedragen zijn expliciet **EUR cash exclusief btw**, handmatig geregistreerd. Geen impliciete conversie van punten, vouchers, GBP of USD. `confirmed` betekent door de lokale gebruiker bevestigd met een bewijsreferentie, niet door bank/provider geverifieerd. Voer een factuur of een payout slechts één keer als cash in; koppelen/reconcilieren komt later. Pending telt niet als kasopbrengst.

Omzet = confirmed revenue − refunds; kosten = confirmed expenses − expense refunds; operationele kasbijdrage = omzet − kosten. Tegenboeking keert één bevestigde oorspronkelijke post volledig om; geen wissen van historie, geen tweede reversal en geen reversal van een reversal. Pending bevestigen zet de ontvangstdatum op de werkelijk aangeleverde datum. API-input wordt begrensd en transactiereferenties zijn globaal uniek om retries niet dubbel te boeken. Gebruik pseudonieme klantcodes, geen volledige bankafschriften in de app of Git.

Actieve tijd heeft een eigen referentie en werksoort. Planningwaarde van eigen tijd is initieel **€15/uur als expliciete aanname**, aanpasbaar per experiment; geen werkelijk betaald loon of bankkosten. Economische bijdrage trekt die tijdswaarde af. Nettowinst na complete bedrijfs-/belastingadministratie is nog niet geïmplementeerd; de UI noemt operationele kasbijdrage als tussentijdse proxy. Doelen zijn €10 omzet en €100/500/1.000/5.000+ maandelijkse nettowinst, geen successimulatie.

## Opslag en migratie

Memory is een tijdelijke ontwikkeloptie; de UI waarschuwt dat alle records bij API-herstart verdwijnen. Gebruik MongoDB en exports voor echte administratie. `createStore` voegt bij een oud snapshot een afzonderlijk leeg portfolio toe zonder bestaande records te herschrijven. Bij de eerstvolgende succesvolle mutatie wordt het mee opgeslagen.

De serialized snapshotstore bewaart gewijzigde state atomair op één document. Mislukte callbacks committen niets; memory wijzigt pas na succesvolle persist. Dit voorkomt dubbele lokale updates in één proces. Het is geen multi-worker locking en geen multi-tenant administratie. Normaliseer naar afzonderlijke experiment/evidence/ledger/time/job/approval-collecties met owner-scoped indexes en transacties vóór langdurige of externe schaal. Run-/beslislogs hebben een limiet; businessrecords groeien nog en zijn onderworpen aan MongoDB-documentgrootte. Geen onbeperkte productie-ingest op deze basis.

## Eerste leverbare zakelijke module

`feed-audit` verwerkt een expliciet aangeleverde CSV met maximaal 12 KB en 200 productrijen. Het conventionele basisprofiel controleert id/titel/link/image_link/price/availability, lege waarden, unieke IDs, enkele lengtes en syntax. Het downloadbare JSON bevat regel, veld, code en hersteltekst.

Het profiel omvat niet alle vereisten van Google, alternatieve structured titles, GTINs/varianten, productcategorieën, landregels, rechtsgeldigheid, prestaties of websitebereikbaarheid. Er is geen netwerkfetch. Zie [Google-productspecificatie](https://support.google.com/merchants/answer/7052112?hl=en) voor de bredere bronregels. De klant krijgt geen certificaat of commerciële verbeteringsgarantie; een menselijke reviewer controleert interpretatie vóór betaalde levering.

## Hergebruik en operationele grenzen

Express behoudt request-IDs, JSON/bodylimieten, loopback-hostrestrictie, origincontrole en centrale foutafhandeling. De UI gebruikt dezelfde API-client en componentstijl. Geen nieuwe runtimeafhankelijkheden of betaalde providers zijn toegevoegd. Het project blijft lokaal zonder authenticatie; publiceer het niet als klantendienst voordat identiteit, security, dataverwerking en verkoopgereedheid passend zijn geregeld.

## AI-gateway, los van business-uitvoering

De [AI-gateway](ai-setup.md) is een apart, backend-only contract (`listModels/status/complete`) met OpenRouter en mockadapters. Live OpenRouter-prompts zijn een specifieke expliciete bevoegdheid voor openbare/synthetische conceptvoorbereiding; de algemene lokale module-uitvoerder krijgt hierdoor geen netwerk-, mail- of betaalrechten.

`state.ai` bewaart taken, modelpogingen, rollen, beperkte contextgeheugenrecords, interne reviews en USD-verbruiksaggregaten, apart van echte EUR-geldstromen en surveyfixtures. Elke providerpoging wordt vóór verzending vastgelegd. Onzekere kosten of onverwachte charges blokkeren vervolgwerk; een herstart wist counters of noodstop niet bij MongoDB. Snapshot-/single-processbeperkingen blijven gelden.

De eerste Sales-workflow ontvangt uitsluitend geselecteerde bewijs-ID's, een behoefte, classificatie en een expliciete prijshypothese. Er zijn geen modeltools of vrije agentloops. De uitvoer krijgt structuurcontrole en een hashgebonden interne eigenaarreview, geen autonome commerciële bevoegdheid. Contextgeheugen bestaat uit beperkte bronverwijzingen, hash en conceptuitkomst; er is geen onbegrensde gedeelde chat of automatische mailboxcontext.

De negen rolrecords maken latere providers/toewijzingen uitbreidbaar, maar vertegenwoordigen nog geen negen implementeerde workflows. Lokale modellen kunnen later het providercontract invullen; er is nu geen lokale inferenceadapter of kwaliteitsbenchmark. Privacyclassificatie blijft een eigenaarverantwoordelijkheid met beperkte technische filters.

## Customer Acquisition Engine

`acquisition/catalog.js` defines independent services/countries and empty state. `TedDiscoverySource` implements a bounded `discover(input)` source contract, normalizes official request evidence and filters notice types/deadlines. Future directory/search/freelance/inbound adapters should return the same explicit provenance and unknown values; they must not invent need from company existence. Manual inbound/reference registration already uses this CRM contract, with distinct owner-recorded provenance.

`acquisition/service.js` handles discovery reservations, procedure deduplication, separate evidence/owner qualification, source-based deterministic analysis, contact attestations, persistent company/domain suppression, draft hashes/revisions and communication history. Contact permission is not inferred by discovery. No agent can send, sign, spend or deliver through these routes. The Vue acquisition view reuses the existing API client and local security boundary.

`state.acquisition` is added non-destructively to legacy snapshots; no mock lead seed exists. Actual cash links lead IDs to the existing `portfolio.entries`; measured CRM time is linked to `portfolio.timeEntries`. Estimates and conversion states create no revenue. MongoDB tests cover reconnection, opt-out, stale drafts, time and cash links. This remains a single-process snapshot design with finite CRM caps, not a distributed production CRM.

The existing OpenRouter gateway remains the only cloud AI path, unchanged and free-only with strict privacy. Acquisition is deliberately deterministic while a suitable live model route is unproven. There is no shadow provider, relaxed privacy, paid fallback or automatic prospect context passed to the old feed-specific AI workflow. A later model-assisted acquisition step must reuse that gateway's reservations, accounting and privacy gates and prove value over the current baseline. Ollama is investigated but not installed or claimed as implemented.

## Toegevoegd: beperkte Production Engine

`production/{brief,model,files,sandbox,git,service,preview}.js` hergebruikt de bestaande snapshotstore, centrale fouten, OpenRouter-provider, prijs-/privacybeleid en gedeelde usage-accounting. Een lokale Ollama-provider is alleen beschikbaar na expliciete fallbackgoedkeuring. De productiecontext is synthetisch en staat los van de echte CRM; er wordt geen klantcontext automatisch doorgestuurd.

De enige modeltool schrijft een schema-gevalideerd inhoudsbestand. Vaste vertrouwde scripts produceren en testen het uitvoerbare websiteproject onder macOS OS-beperkingen. Runstatus, modelpogingen, quota, noodstop, plannen, hashes en review staan persistent in MongoDB; projectbestanden/revisies staan genegeerd op disk. Privépreview draait op een aparte loopbackpoort; definitieve bronexport vereist exact-artifact eigenaarreview. Commerciële lancering wordt niet door die review geautoriseerd.

Databasebeveiliging: [aparte TLS/SCRAM-instance en beperkte approl](secure-database.md). Eén snapshotwriter blijft een architectuurgrens; meerdere workers en publiek gebruik vereisen andere opslag-/authenticatiekeuzes. Uitbreiding naar vrije code/shell gebeurt pas met geschikte container/VM-isolatie en expliciete resource-/dependency-/netwerkregels. Details en eerlijk gemeten beperkingen: [productie-engine](production-engine.md), [validatie](production-validation.md).

## Universal Runtime V2

Zie [implementatie en grenzen](ai-runtime-v2.md). Eén gedeelde gateway omvat expliciet taakprivacy, goedgekeurde immutable policyhashes, provider-/modelcatalogus, endpointprijzen en conservatieve budgetreserveringen. Eén engine registreert workflows en beperkte tools, bewaart context/checkpoints en koppelt onafhankelijke verificatie terug naar de ontwikkelloop. De eerste nieuwe workflow produceert eigen clientcode en voert Playwright/Chromium-QA binnen het platform uit. Geen modeltools kunnen de eigenaarpolicy wijzigen, secretfiles lezen, hostcode uitvoeren of communiceren met prospects.

Mongo-snapshots hebben `minimize:false` om beleidsobjecten/hashintegriteit bij herladen te behouden en een CAS-revisie om stale writers af te wijzen. Er is nog geen meerdere-workerscheduler of transactionele genormaliseerde grootboekopslag. Authenticated owner approval is een aparte private sleutelpoort; publieke netwerktoegang blijft uitgeschakeld. De bestaande Sales/templatepaden blijven apart herkenbare legacy-workflows terwijl modules incrementeel migreren.
