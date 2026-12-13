# Roadmap — privaat AI-bedrijfsbesturingssysteem

Bijgesteld op 9 december 2026. Het interne platform wordt private bedrijfsinfrastructuur die voor de eigenaar klanten helpt verwerven, opdrachten uitvoeren en inkomsten beheren. We bewijzen eerst eigen acquisitie, levering en winst. Premium SaaS is een mogelijke latere commercialisatie, pas na afzonderlijke validatie. Zie de [bedrijfsstrategie](bedrijfsstrategie.md) voor de commerciële keten, agentrollen, vier autonomieniveaus en [kortste route naar de eerste klant](bedrijfsstrategie.md#kortste-realistische-route-naar-de-eerste-betalende-klant).

Het [marktonderzoek naar vijftien proposities](marktonderzoek.md) blijft de onderbouwde hypotheselijst. Enquêtes blijven één klein [afzonderlijk experiment](inkomstenstrategie.md). Hun uitkomsten blokkeren geen van de onderstaande zakelijke stappen.

## Nu beschikbaar en behouden

- Werkende Vue/Vite- en Express-basis, centrale fouten, lokale toegangsgrenzen en memory/optionele MongoDB-snapshotopslag.
- Apart portfolio met experimenten, bron-/interviewsignalen, actieve tijd, lokale beleidsregels en een leeg startend echt cashgrootboek.
- Handmatige EUR-omzet/kosten/refunds, pending/confirmed, unieke referenties en correctie-tegenboekingen. Geen bankverificatie of volledige nettowinstboekhouding.
- Lokale module-uitvoerder met toggles, overlap-/quotacontrole, uitvoeringslog en stop-/overspendgrenzen.
- Beperkte lokale productfeed-CSV-check met foutcodes en JSON-rapport; geen volledige Merchant-validatie of klantvriendelijk eindpakket zonder review.
- Behouden survey-demo, tests en niet-destructieve toevoeging van een portfolio aan oude snapshots.
- [OpenRouter-fundament](ai-setup.md): backend-only sleutel, dynamische modellen/prijzen, conservatieve legacy free-only-defaults, mockstandaard, begrensde fallback, USD-token-/kostenregistratie, persistente limieten en noodstop.
- Eerste ondersteunde Sales-workflow: geselecteerd behoeftebewijs → intern pilotconcept → versiegebonden eigenaarreview. Geen automatische verzending, overeenkomst of geldboeking. Negen rollen zijn configureerbaar; geen negen autonome agents gebouwd.

Nu ook beschikbaar: [Customer Acquisition Engine](customer-acquisition.md) met live TED-discovery, bronbewaring, minimale CRM, handmatige kwalificatie, contactvoorkeuren/opt-outs, hashgebonden conceptreview, tijd en koppeling aan het echte cashregister. De [praktijktest](customer-acquisition-validation.md) bevat tien echte dossiers en drie voorbeeldanalyses; nog geen tien verkoopgekwalificeerde klanten.

Nog niet beschikbaar: autonome verkoopkwalificatie, e-mailuitvoering, commerciële contractuitvoering, volledige project-/leveringsworkflow, facturatieconnectoren of een autonoom opererende onderneming. De lokale module-uitvoerder blijft betaald/extern werk weigeren. De afzonderlijke AI-gateway mag alleen expliciet aangeleverde publieke/synthetische conceptcontext verwerken binnen zijn prijs-/privacybeleid. De strikte live gratis route is door providerprivacy beperkt; de ene geslaagde synthetische proef geeft geen productie- of klantdata-acquisitierechten.

## Actuele mijlpaal — Universele AI-infrastructuur en Production V2

De [gedeelde runtime](ai-runtime-v2.md) vervangt platformbrede free-only/privacy-aannames door taakbeleid, exacte eigenaarsgoedkeuring, budgetreserveringen, endpointprijzen, modelrouting, toolrechten en persistente uitvoeringslussen. OpenRouter is de cloudgateway; Ollama blijft aanvullend. Betaald gebruik is geïmplementeerd maar nog niet geactiveerd. De [lokale praktijkresultaten](production-v2-validation.md) bepalen de vervolgstap; geen model krijgt een kwaliteitsclaim op basis van prijs of naam.

De nieuwe clientcodeworkflow schrijft eigen HTML/CSS/JS en voert zelf Chromium-QA en screenshots uit. De bestaande snelle templateworkflow blijft behouden. Deze uitbreiding is nog geen vrije servercode-, dependency- of algemene terminalagent. Er is nog geen autonome visuele criticus, volledig multi-agentbedrijf of betrouwbare commerciële websitelevering bewezen.

1. Rond de drie synthetische maatwerkcases en betekenisvolle revisies af tegen onafhankelijke acceptatiecriteria. Bewaar ook mislukte pogingen, onbekende tokens en menselijke engineering; tel geen groen artifact zonder de checks.
2. Vergelijk daarna geselecteerde betaalde modellen op dezelfde briefs, met expliciete limieten en één vooraf goedgekeurd totaalbudget. Geen betaalde calls, top-ups of ruimere privacy voordat de eigenaar het concrete beleid goedkeurt. Geen goedkoopste-eerststrategie.
3. Gebruik gemeten functionele uitkomsten voor routing, en laat ontwerpkwaliteit afzonderlijk beoordelen. Beoordeel ook het door het model geleverde ontwerp op leesbaarheid, hiërarchie en aansluiting op de briefing. Maak foutcontext en revisiecriteria concreet voordat meer agentrollen worden toegevoegd.
4. Voeg pas na dit bewijs een container/VM-runner toe voor gegenereerde servercode, installaties en bredere terminalcommando’s: standaard geen netwerk, mount alleen het project, geen Docker-socket/secrets, versiegebonden dependencygoedkeuring, CPU/RAM/proces-/diskquota en audit. De huidige macOS-beperkingen blijven voor vertrouwde statische bouwstappen.
5. Migreer andere zakelijke workflows naar dezelfde gateway/toolcontracten. Onderzoek/CRM blijven parallel beschikbaar; geen aparte model-, budget- of agentstack per inkomstenmodule. Later pas waarde bewezen multi-model planning/ontwikkeling/review en internationale kanalen.
6. Bewijs per dienst kwaliteit, herstelbaarheid, doorlooptijd en bijdrage na acquisitie-/leveringskosten. Eigenaar blijft beslissen over commerciële lancering, contracten, gevoelige communicatie, uitgaven en finale oplevering. Geen verkoop van nog niet betrouwbaar leverbare software.

De nieuwe eigenaarspoort beschermt beleids- en finale artifactgoedkeuring met een private lokale sleutel. Het dashboard blijft loopback-only en is geen publiek geauthenticeerd SaaS-product. Mongo-snapshots behouden nu lege beleidsobjecten en gebruiken compare-and-swap tegen verouderde schrijvers. De oude onbeveiligde instance is uitsluitend onderzocht; andere databases bleven ongewijzigd.

## Behouden basis — Productie en projectuitvoering

Bijgesteld op 10 december 2026: acquisitie en productie lopen parallel. De eerstvolgende technische investering is aantoonbare leveringscapaciteit, geen volledig dashboard of negen-agentenplatform. Per dienst geldt een afzonderlijke commerciële poort: bewezen uitvoeringskwaliteit, realistische marge en expliciete lanceringstoestemming van de eigenaar.

**Eerste verticale workflow:** fictieve kleine groenstudio → gevalideerde briefing → begrensde modelselectie/tool call → werkelijk bronbestand → vaste compiler → vier werkende pagina’s → geïsoleerde build/tests → lokaal Git-checkpoint → privépreview → feedback/revisie → hashgebonden eigenaarreview → bronexport. Zie [productie-engine](production-engine.md) en [gemeten praktijkproef](production-validation.md).

1. Bewijs de beperkte templategestuurde websiteworkflow. Meet API-kosten, tokens, uitvoering, mislukte pogingen, menselijke correcties, mobiel gedrag en revisies; beoordeel kritisch tegen klantverwachtingen.
2. Los concrete leveringsgaten op: echte contactafhandeling in een afzonderlijk goedgekeurde omgeving, klantcontent/beeldrechten, juridische tekst, acceptatiecriteria en hosting-/onderhoudsafspraken. Geen volledige websites verkopen zolang deze niet betrouwbaar leverbaar zijn.
3. Breid pas daarna uitvoering uit naar vrijere codebestanden, met container/VM-isolatie, versiegebonden dependencygoedkeuring, resourcequota, allowlistnetwerk en onafhankelijke browser-QA. macOS sandbox-exec is verouderd en alleen een beperkte lokale tussenstap.
4. Bewaar echte projectcontext, eisen, taken, revisies, testbewijzen en kosten in de gedeelde infrastructuur. Geen automatisch opnieuw starten na een crash of onzekere providerkosten.
5. Behoud eigenaarcontrole over uitgaven, bindingen, gevoelig klantcontact, definitieve oplevering en commerciële lancering. Een interne bronexport is geen verkooptoestemming.

**Database:** aparte loopback MongoDB met TLS, SCRAM-SHA-256, aparte eigenaar-/appaccounts en beperkte approl; bestaande CRM gemigreerd. Oude broninstance niet stilzwijgend wijzigen omdat daar andere databases staan. Volgende beveiligingsstappen: versleutelde off-device backups + herstelproef, certificaatrotatie, toegangsbeheer vóór enige externe beschikbaarheid, en vervanging van één snapshot door genormaliseerde, transactionele opslag vóór meerdere workers.

## Parallel — Klantacquisitie en dienstvalidatie

De [tien onderzochte kleine Belgische zaken](belgian-small-business-prospects.md) blijven echte onderzoeksdossiers, zonder bevestigde betaalvraag of verleende contactrechten. TED blijft een vraag-/partnerbron; specialistische overheidsopdrachten zijn geen automatische solo-verkoopkansen.

- Blijf behoeftebewijs, kanaalrechten, opt-outs, kwalificatie en gepersonaliseerde concepten verbeteren. Geen automatische berichten.
- Valideer website-/UX-diensten, niet-gevoelige procesautomatisering en de bestaande feedpilot afzonderlijk. Beloof uitsluitend het deel dat wij aantoonbaar kunnen leveren.
- Gebruik inbound of een toegestane introductie om behoefte, budget en acceptatie te bevestigen. Laat de eigenaar ontvanger, bericht en kanaal goedkeuren.
- Start verkoop van één dienst zodra de productiepoort én expliciete eigenaarstoestemming zijn vastgelegd; wacht niet op alle toekomstige modules.
- Meet ontvangen omzet en volledige voorbereiding/levering/kosten. Geen fictieve omzet, klantresultaten of referenties.

## Afzonderlijk experiment — Feedpilot verkoopgereed maken

**Doel:** dit bestaande experiment behouden naast website-/UX- en procesdiensten. De eerste betaler bepaalt welke propositie voorrang krijgt; enquêtes en feeds blokkeren andere diensten niet.

1. Gebruik de begrensde behoefte→pilotconceptworkflow waar zij voorbereiding bespaart; maak vervolgens één eigenaar-gecontroleerd aanbodblad, voorbeeldherstelkaart, klantinvoercheck en acceptatiecriteria. Vergelijk met een deterministisch sjabloon voordat extra AI-stappen worden toegevoegd.
2. Testprijs als aanname: €39 exclusief eventueel toepasselijke btw, voor één passende export van maximaal 200 rijen/12 KB, menselijke controle, herstelkaart en één verduidelijkingsronde.
3. Leg uitsluitingen, beschikbare capaciteit, bewaartermijn en afhandeling van ongeschikte invoer vast. Geen certificering, advertentieresultaat of niet-geteste controle beloven.
4. Laat de eigenaar prijs, voorwaarden, facturatie-/ontvangstwijze en definitieve verkooptekst beoordelen. Geen checkout, publieke klantomgeving of nieuwe abonnementen bouwen als dat niet nodig is.
5. Budget: nul nieuwe externe cashuitgaven zonder expliciet akkoord; maximaal acht volgende bouwuren vóór koopbewijs. Alle overige actieve tijd eveneens registreren.

**Autonomie:** handmatig/ondersteund voor commerciële besluiten; semi-autonoom voor de bestaande toegestane lokale checks.

**Gereed wanneer:** scope en voorbeeld leverbaar zijn, een passende betaal-/factuurroute bestaat en de eigenaar een concrete aanbieding kan goedkeuren. Geen prospect of omzet verzinnen om deze fase af te vinken.

## Fase 2 — Eerste gekwalificeerde klant verwerven

**Doel:** behoefte en betaling bewijzen via een kleine, zorgvuldige acquisitieketen.

- Stel maximaal vijf passende kleine web-/Shopping-bureaus voor met bron, relevantie, vermoedelijke rol en expliciete onzekerheden. Bestaande warme contacten zijn nog niet vastgesteld.
- Controleer vóór benadering of het kanaal en de contactroute voor dit doel zijn toegestaan. Leg voorkeuren, eerdere benadering, afmelding en databeperkingen vast; publiek vindbaar is geen automatische toestemming.
- AI bereidt vragen en een persoonlijk eerste bericht voor. Eigenaar keurt concrete ontvanger, tekst en kanaal goed. Geen berichten versturen als onderdeel van alleen deze roadmapwijziging.
- Begrijp de huidige werkwijze, bestaande gratis tools en het resterende probleem vóór een offerte. Geen respons als koopintentie tellen.
- Bereid één afgebakende offerte en projectplan voor. Eigenaar blijft verantwoordelijk voor bindende voorwaarden, toezeggingen en prijsafwijkingen.

**Technische ondersteuning beschikbaar:** de minimale CRM, kanaalrechten, opt-outs, communicatiehistorie en conceptreview zijn nu geïmplementeerd. Gebruik deze voor echte gesprekken; bouw geen grotere CRM-suite of agentzwerm zonder gemeten knelpunt.

**Autonomie:** ondersteund. Een eerste e-mailconnector wordt pas gekozen en gebouwd bij geautoriseerde toegang en een concrete te verzenden actie. Eerst concept/goedkeuring, geen autonome sequence.

**Gereed wanneer:** één passende klant een duidelijk omschreven betaalde opdracht aangaat. Eerste leergrens vijf passende gesprekken; maximaal tien na relevant bewijs en een eigenaarbesluit.

## Fase 3 — Eerste opdracht betrouwbaar leveren en betaling vaststellen

- Leg overeengekomen scope, inputbevoegdheid, taken, acceptatiecriteria, prijs en planning vast.
- Laat lokale controles en reproduceerbare tests automatisch draaien; bereid een klantvriendelijke herstelkaart voor.
- Voer inhoudelijke en onafhankelijke QA uit. Twijfel of falen blokkeert gereedmelding; AI mag geen bevindingen of testbewijs verzinnen.
- Laat de eigenaar de exacte eindversie, ontvanger en definitieve oplevering goedkeuren. Geen directe productieaanpassingen bij de klant.
- Bereid factuur en betaalopvolging voor binnen overeengekomen afspraken. Registreer werkelijk ontvangen geld, fees, refunds en alle actieve tijd met bronreferenties.
- Vraag na passende goedkeuring feedback en toets een volgende betaalde controle. Een losse audit is geen terugkerend abonnement.

**Mijlpaal:** minimaal €10 werkelijk ontvangen omzet; geen pending, punten, fictieve order of dubbelgetelde payout. Beoordeel daarnaast de volledige pilotmarge en klantacceptatie.

**Stop/versmal:** geen betaalde pilot na tien passende gesprekken, gratis zelfdiagnose volstaat, of normale levering blijft boven dertig minuten bij de testprijs. Bij gebrek aan behoefte de volgende hypothese toetsen, niet de infrastructuur blijven uitbreiden.

## Fase 4 — Herhaalbare acquisitie en levering, richting €100 nettowinst/maand

**Doel:** dezelfde commerciële keten herhalen zonder ieder project opnieuw uit te vinden.

- Meet contact → behoefte → offerte → order → geaccepteerde levering → betaling. Houd mislukkingen en acquisitie-/supporttijd zichtbaar.
- Maak herbruikbare opdracht-, ontwerp-, code-, rapport-, QA- en overdrachtssjablonen op basis van werkelijke herhaling.
- Voeg minimale project-/taakrecords, artefactversies, QA-bewijs en factuur-/payoutreconciliatie toe waar nodig.
- Test betaalde herhaalvraag vóór onderhouds- of abonnementscontracten. Eigenaar keurt nieuwe verplichtingen en voorwaarden goed.
- Versterk duurzame opslag, backups/herstel, klantdata-afspraken, geheimenbeheer en toegangsscheiding vóór live klantconnectors of extern bereik. Normaliseer groeiende records wanneer de snapshotgrenzen dat vereisen.

**Gereed wanneer:** een volledig gereconcilieerde maand positieve nettowinst volgens de vastgelegde kostendefinitie toont, met voldoende kwaliteit en beheersbare menselijke last. De app toont tot die tijd slechts expliciet gelabelde tussenmetingen. Eigen tijd blijft apart gewaardeerd.

## Fase 5 — Gespecialiseerde agents en begrensde autonome workflows

Dit werk begint bij bewezen knelpunten, niet bij een vooraf vast aantal agents. De [agentrollen in de strategie](bedrijfsstrategie.md#modulaire-multi-agentdoelarchitectuur) zijn logische verantwoordelijkheden. Begin met een eenvoudige orchestrator en gestructureerde taakoverdracht; splits uitvoering pas bij aantoonbaar kwaliteits- of rechtenvoordeel.

**Commerciële keten:** research → leadgeneratie → behoefte/kwalificatie → persoonlijke outreach en e-mailopvolging → CRM → offerte → planning → ontwerp/bouw → QA → eigenaarrelease → facturatie/betalingen → onderhoud/abonnement.

**Gedeelde services:** Opportunity Discovery, Business Validation, Automation, Revenue Management, Cost Management, Performance Analytics en Risk Management blijven verantwoordelijk voor bewijs, uitvoering, geld en grenzen. Leads/projecten zijn eigen domeinen en geen surveyrecords.

**Verplichte techniek vóór echte externe autonomie:**

- Workflowgebonden rechten, tools, data, kanaal, ontvangers, budget, looptijd en intrekking; concrete approval per relevante actie/versie.
- Centrale contactvoorkeuren/suppressies en controle direct vóór verzenden, ook bij retries en nieuwe experimenten.
- Duurzame taken, idempotency per side effect, limieten, retries/backoff en veilige stop/herstel.
- Kosten vooraf reserveren en werkelijk verbruik reconciliëren; budget alleen is nooit toestemming voor een uitgave.
- Geïsoleerde klant-/projectcontext, secretsbeveiliging, audittrail en bescherming tegen instructies uit onbeheerde mail/webinhoud.
- Onafhankelijke QA en escalatie bij klachten, gevoelige communicatie, scopewijziging, ontbrekende rechten of falende tests.

**Vier niveaus:** handmatig, ondersteund, semi-autonoom en autonoom binnen expliciet mandaat. Een workflow krijgt pas meer autonomie na voldoende echte uitvoeringen zonder onopgeloste kritieke fouten en een eigenaarbesluit. Die drempel wordt vóór de proef vastgelegd; geen willekeurig succespercentage achteraf kiezen.

**Eigenaarsgrenzen blijven gelden op elk niveau:** bindende contracten, gevoelige klantcommunicatie, uitgaven en definitieve productoplevering. Routinewerk binnen goedgekeurde scopes kan later zelfstandig, deze besluiten niet stilzwijgend.

## Fase 6 — €500 → €1.000 → €5.000+ maandwinst en verdere groei

De bedragen zijn ambities, geen voorspellingen of toegangspoorten die onderzoek blokkeren. Schaal op basis van bewezen vraag, kanaalrendement, retentie, leveringscapaciteit en volledige marge. Groei hoeft niet te bestaan uit meer interne dashboardfuncties of verkoop van de orchestratielaag.

- Volg minimaal meerdere opeenvolgende cohorten/maanden op herhaalaankopen, churn, supportminuten, volledige kosten en terugverdientijd van acquisitie/ontwikkeling.
- Meet autonomie over de hele keten: menselijke minuten per order, foutloos geleverde workflows, escalaties en hersteltijd.
- Automatiseer gevalideerde routineacquisitie en onderhoud binnen kanaal-/privacyregels; geen groei door spam of ongeautoriseerde data.
- Vergroot werkcapaciteit met queues, projectisolatie en modules wanneer werkelijke belasting dat vraagt. Geen generieke publieke multi-tenant SaaS-laag zonder eigen zakelijke noodzaak.
- Voeg een tweede inkomstenmodel toe als de eerste keten voldoende herhaalbaar is; onderzoek blijft ondertussen parallel. Stop verliesgevende experimenten met behoud van audit- en leergegevens.
- Nieuwe uitgaven, grotere bevoegdheden, prijs-/contractwijzigingen en belangrijke externe beslissingen blijven expliciete eigenaarbesluiten.

Het eindbeeld is een private AI-bedrijfsvoering die daadwerkelijk klanten bedient en winst genereert. De eerstvolgende stap blijft klein en toetsbaar: één passend probleem, één concrete koper, één gecontroleerde levering en één echte betaling.

## Eerstvolgende economische proef na de AI-integratie

Meet op drie openbare/synthetische cases de voorbereidingstijd en correcties met en zonder AI. Een voorgestelde startgrens is twintig minuten totale besparing, zonder geaccepteerde verzonnen feiten of onbevoegde handelingen. Bij onvoldoende voordeel het gewone sjabloon gebruiken. De commerciële gate blijft een echte betalende klant, niet een werkend modelantwoord.

Het [gerichte vervolgonderzoek](ai-business-validation.md) houdt naast feedherstel een beperkte aanvraag-/CRM-overdrachtsproef voor installatie-/servicebedrijven open. Generiek AI-webdesign wordt alleen verder getoetst bij een specifieke ontbrekende klantuitkomst; een AI-builder of mooi dashboard alleen is geen voldoende propositie. Enquêtes blijven onafhankelijk parallel.
