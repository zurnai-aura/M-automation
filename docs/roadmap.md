# Roadmap — Income Automation Hub als inkomstenportfolio

Visie bijgesteld op 8 december 2026: een grotendeels autonoom systeem dat legitieme kansen ontdekt, valideert, uitvoert, financieel beoordeelt en begrensd opschaalt of stopt. Enquêtes zijn één onafhankelijk experiment, geen architectuurkern en geen voorwaarde voor ander onderzoek.

Zie [marktvergelijking van 15 concrete modellen](marktonderzoek.md), [de drie goedkope proeven](marktonderzoek.md#drie-experimentkaarten), [architectuur](architecture.md) en [code-audit](codebase-audit.md). Het eerdere [enquêteplan](inkomstenstrategie.md) geldt uitsluitend voor die afzonderlijke proef.

## Beslisprincipes

- Hypothese, extern marktsignaal, eigen interview, koopintentie en ontvangen geld blijven verschillende bewijsniveaus.
- Geen omzet uit testdata, API-aanbod, punten of pending. Werkelijke kosten verdwijnen niet door een budgetblokkade.
- Een euro ontvangen is geen euro winst. Volg cash, refunds, volledige operationele kosten en eigen tijd apart.
- Automatische levering is pas waardevol bij herhaalbare acquisitie en voldoende marge. Meten vóór extra infrastructuur.
- Menselijke goedkeuring voor klantcontact, uitgaven, contracten, publicaties, gevoelige data en belangrijke externe besluiten. Goedkeuring bindt aan scope, budget, ontvanger, vervaldatum en intrekbaarheid; een generieke toggle is geen volmacht.
- Ontdekking/onderzoek voor andere modellen loopt onafhankelijk van de enquêteproef. Stopcriteria gelden per experiment, niet voor het hele portfolio.

## Fase 1 — Herbruikbare basis en eerste zakelijke proef (nu)

**Behouden:** Vue/Vite, Express, centrale fouten, lokale beveiligingsgrenzen, memory/MongoDB-opslag, surveyadapters en bijbehorende tests.

**Deze wijziging implementeert:**

- Apart inkomstenportfolio met drie zakelijke hypotheses en de enquêteproef, zonder fictieve omzet of klanten.
- Generieke experimentregistratie; nieuwe hypothese aanmaken kan via API, zonder surveyplatform.
- Handmatige echte EUR-cashregistratie: revenue, expense, refund, expense refund, pending/confirmed, unieke referenties en correctie-tegenboekingen. Geen bankconnector of automatische bewijsverificatie.
- Actieve tijd, bron-/interviewsignalen, lokale budgetten, beslisredenen en reviewtermijn per experiment.
- Gedeelde lokale module-uitvoerder: discovery-wrapper voor de bestaande mocksurveys, portfolio-review en eerste productfeed-audit. Onafhankelijke module-aan/uit, runlog, limiet en overlapblokkade.
- Stop/paused- en overspendblokkade voor gekoppelde runs. Suggesties voor review/stop/schaal; geen autonome uitgaven of schaalacties.
- Lokale CSV-audit met begrensde parsing, foutcodes, herstelregels en downloadbaar JSON-rapport; geen websites benaderen of productdata wijzigen.
- Oude snapshots krijgen een leeg portfolio erbij; bestaande surveyrecords blijven behouden. MongoDB bewaart dit nog als één atomair snapshot, niet als schaalbare multi-tenant administratie.

**Acceptatie:** bestaande surveytests slagen; nieuwe tests bewaken nulstart, kasberekening, pending, refunds/correcties, dubbele records, budgetblokkade zonder verborgen verlies, CSV-fouten en stop-/modulegrenzen. Browserflow maakt een echt berekend voorbeeldrapport zonder klant- of omzetclaim.

## Fase 2 — Drie goedkope validatietrajecten naast elkaar

1. Productfeed-herstelpilot: eerste leverbare beperkte dienst, maximaal acht volgende bouwuren.
2. Niche-tenderbriefing: officiële data en twintig gelabelde matches, nog geen algemene notificatie-SaaS.
3. API-contractbewaking: incidentbewijs op fixtures en passende bureaus, geen live gateway.

Onderzoek kan parallel, grote bouwinspanningen niet. Extern pilotbudget start op €0; uitgaven en concrete benadering pas na menselijk akkoord. Gesprekken en betaalverzoeken hebben een goedgekeurde tekst/ontvanger/scope. De actuele vergelijking bepaalt welk experiment wordt gepauzeerd als er geen betalingsbewijs volgt. Enquêtes blijven een begrensde persoonlijke proef met de eigen stopregels.

**Eerste financiële mijlpaal:** €10 werkelijk ontvangen voor een eerlijk geleverde dienst/product. Zonder betaalwijze/facturatiegereedheid en koper geen autonome “verkoop” simuleren.

## Fase 3 — Van betalingen naar betrouwbare €100 nettowinst/maand

- Volledige administratie: transactiedata invoeren/bewerken via UI, pending bevestigen, refunds/fees koppelen, correcties en reconciliation/export. De API ondersteunt de eerste bevestiging/tegenboeking al; UI en bankimport volgen.
- Normaliseren naar owner-scoped MongoDB-collecties, migraties, unieke indexes en atomische transacties. Backups/herstel testen vóór langdurige echte administratie.
- Contractscope, dataretentie, authenticatie en audittrail vóór externe hosting of klantdata. Geheimen versleutelen en tenantisolatie vóór live connectors.
- Kosten van acquisitie, ontwikkeling, support en onderhoud registreren; kaswinst als tussentijdse proxy onderscheiden van volledige nettowinst.
- Eén verkoopkanaal en een tweede betaalperiode testen; eenmalige pilots niet als MRR tellen.

**Doorgaan:** volledige maandreconciliatie, positieve bijdrage, beheersbare menselijke last en herhaalvraag. **Stop/versmal:** geen betaalde pilot na de vooraf gekozen gesprekken, gratis alternatief lost het probleem afdoende op, of support vernietigt de marge.

## Fase 4 — €500 → €1.000 nettowinst/maand en begrensde autonomie

- Alleen het winnende patroon productiseren: officiële databron, queues, idempotency, retries/backoff, dead-letter, source timestamps en uitvoerings-/kostenreservering.
- Opportunity Discovery Engine verzamelt toegestane openbare signalen; Business Validation Engine vergelijkt hypotheses met echte conversie-/margegegevens. Nieuwe signalen leiden eerst tot een voorstel.
- Approval workflow met concrete actie, euro-/tokenlimiet, rate limit, ontvanger/doel, vervaldatum en intrekking; controles direct vóór uitvoering.
- Centrale Cost Management met shared overhead én per-module marginale kosten; vooraf budget reserveren, daarna werkelijk verbruik afrekenen. Geen dubbele toewijzing.
- Outcome-monitoring, incidenten, kill switch en veilige rollback. Geen nieuwe klanten onboarden boven capaciteit.

**Acceptatie:** minstens drie cohorten/maanden met betaalde retentie en positieve volledige marge; bekende supportminuten, acquisitiekosten en terugverdientijd. Autonomiepercentage meet aantallen probleemloos geleverde runs én menselijke minuten over de hele keten, niet alleen automatische taakuitvoer.

## Fase 5 — €5.000+/maand en verdere groei

Geen softwarematige omzetlimiet; wel technische, markt- en bevoegdheidsgrenzen. Schaal succesvolle modules met capaciteit/quotas/queues per tenant, gemeten kostencurves en distributie. Diversifieer pas na bewezen herhaalbare verkoop van de eerste module; een tweede stroom vermindert afhankelijkheid maar verdubbelt mogelijk supportcomplexiteit.

Voeg dynamische portfolio-budgetten, cohortanalyse, churn, kanaalconcentratie en automatische pauze van overtredende taken toe. Budgetverhoging, nieuw kanaal, prijswijzigingen en belangrijke externe acties blijven expliciete menselijke beslissingen totdat afgebakende bevoegdheden anders zijn goedgekeurd.

**Geen toegangspoort op surveyomzet:** surveyresultaten kunnen nul zijn terwijl een B2B-proef doorgaat. Een tegenvallend model wordt gestopt; de gedeelde infrastructuur en relevante leerresultaten blijven behouden.

## Wat niet als werkend wordt voorgesteld

Nog niet geïmplementeerd: autonome web-discovery, klantwerving, facturatie/checkout, bankverificatie, live TED-/API-monitorconnectors, betaalde AI-kostenmeter, volwaardige nettowinstboekhouding, distributed jobs of risicovolle actiegoedkeuring. De huidige uitvoerder weigert betaalde/externe modules volledig. De financiële ambities zijn doelen, geen voorspellingen of reeds verdiende bedragen.
