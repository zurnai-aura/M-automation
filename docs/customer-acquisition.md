# Customer Acquisition Engine — werkende eerste versie

Bijgewerkt 9 december 2026. Doel: echte vraag vinden, uitvoerbaarheid toetsen en een beperkt persoonlijk aanbod voorbereiden. De eigenaar positioneert zich eerlijk als student Digital Experience Design die een digitaal bureau opbouwt. Geen testimonials, fictieve bedrijven of verzonnen resultaten.

## Wat nu echt werkt

De startpagina **Klantacquisitie** importeert echte Belgische dossiers via de officiële TED Search API. De [API-documentatie](https://docs.ted.europa.eu/api/2.0/search.html) beschrijft anonieme toegang en commercieel hergebruik van gepubliceerde opdrachten. Er zijn geen API-key, betaalplan of nieuwe runtimeafhankelijkheden nodig. We scrapen de TED-website niet. Zie ook de [velddefinities](https://docs.ted.europa.eu/ODS/latest/reuse/field-list.html) en [zoeklimieten](https://docs.ted.europa.eu/ODS/latest/reuse/search-api.html).

Eén handmatige zoekactie doet één begrensde API-aanvraag, onderzoekt maximaal 100 publicaties en importeert maximaal tien dossiers. Lokale limiet: tien zoekacties per UTC-dag, minimaal een minuut tussen acties, geen automatische retries of scheduler. Alleen oproepen tot mededinging met een bekende toekomstige datum, benoemde opdrachtgever, beschrijving en relevante tekstmatch worden opgenomen. De API-vlag `ACTIVE` bleek onvoldoende: ook gegunde of verlopen dossiers kunnen daarin staan. Het systeem controleert type en datum daarom zelf en vraagt de laatste versies. Publicatie- en procedure-ID's voorkomen dubbele procedures. Een nieuwe versie vervangt bronbewijs en maakt beoordeling/concepten verouderd.

**Niet gelijkstellen:** bekend bedrijf → echte gepubliceerde vraag → bronselectie → commercieel gekwalificeerd → toegestane contactroute → klant → ontvangen betaling. `evidence-screened` bevestigt alleen de bronselectie. `owner-qualified` vereist een expliciete beoordeling door de eigenaar. Ook `won` boekt geen omzet. Er zijn nog geen klanten, koopintenties of betalingen bewezen.

## Gebruik en persistente preview

De normale ontwikkelmodus blijft bruikbaar. Memory-opslag waarschuwt zichtbaar; MongoDB is nodig om gegevens bij herstart te behouden. Een aparte lokale preview met de echte eerste batch gebruikt een eigen database, zodat de bestaande survey-/portfolioomgeving niet wordt overschreven:

```sh
npm run build
PORT=3002 STORAGE=mongodb MONGODB_URI=mongodb://127.0.0.1:27017/income_hub_customer_acquisition npm start
```

Open [de lokale acquisitiepreview](http://127.0.0.1:3002/#acquisition). Laat één API-proces op deze database schrijven. De UI gebruikt relatieve API-URL's en kan ook normaal via Vite werken. Een Express-startmelding over mockdata verwijst naar de survey-/AI-standaard; de acquisitiebron is expliciet live TED. De CRM-meta toont de werkelijke opslagmodus.

Voor controle van de pipeline, terwijl deze API draait:

```sh
npm run acquisition:validate
```

Het script hergebruikt een afgeronde Belgische batch van dezelfde UTC-dag als die bestaat. Anders doet het één zoekactie. Het bereidt maximaal drie interne concepten voor en schrijft `.local/customer-acquisition-validation.json`, buiten Git. Het script kent geen eigenaarrechten toe, verstuurt niets en gebruikt geen cloud-AI. Zijn eenvoudige onderzoeksvolgorde is geen commerciële kwaliteitsbenchmark. De [eerste praktijktest](customer-acquisition-validation.md) bevat de kritische menselijke deskresearch.

## CRM en waarde vóór betaling

Ieder dossier bewaart bedrijfsnaam, gerapporteerde website, land, taal van de bron, herkomst, datum, bronfragment, behoefte, dienst, niet-bindende waarde met onderbouwing, fit, kwalificatie, kanaalrechten, voorkeuren, geschiedenis, volgende actie en conversiestatus. Een onbekende waarde blijft `null`. Websites en taal zijn brongegevens, geen onafhankelijke verificatie van domeineigendom of communicatievoorkeur.

Ondersteunde diensten: website/UX/UI, procesautomatisering, data-analyse, productfeeds, API-bewaking en maatwerksoftware. De tekstregels zijn transparante relevantiesignalen; ze bewijzen geen defect, betaalbereidheid of uitvoerbaarheid. CPV-boilerplate zoals ‘software development’ wordt niet als concrete behoefte gebruikt. Via handmatige invoer kunnen eigen inboundaanvragen, introducties en brongebaseerde observaties worden geregistreerd; deze blijven als eigenaarregistratie herkenbaar. Geen mailboxconnector, personenverrijking of automatische websitecrawl.

Conceptvormen omvatten een gratis bronreview, een privé-flowconcept, voorbeeldrapport, automatiseringsplan, beperkte betaalde pilot en introductieaanbod. Prijsbanden gelden uitsluitend als testhypothese voor onze kleine dienst, **niet** als prijs voor de volledige aanbesteding. De concepten bevatten bronnen, vragen, uitsluitingen, voorbereiding-/uitvoeringsschattingen en een uitgevoerde regelgebaseerde bronanalyse. Een plan voor een audit of demonstratie is geen voltooide audit of werkend klantprototype. Er worden geen publieke previews gemaakt of klantassets gekopieerd. Franse/Engelse concepten en alle technische/vakinhoudelijke vertalingen vragen eigenaarreview.

## Contactregels en versiegebonden review

Voor België geldt voorafgaande toestemming als uitgangspunt voor reclame per elektronische post. De [FOD Economie](https://economie.fgov.be/nl/themas/online/elektronische-handel/spam/veelgestelde-vragen-over-spam) bespreekt uitzonderingen, waaronder onpersoonlijke adressen van rechtspersonen. Dat is geen algemene vrijbrief voor zakelijke e-mail: hoedanigheid, doel, adres, bezwaar en overige verplichtingen blijven relevant. Een persoonlijk werkadres is niet automatisch zo'n onpersoonlijk adres. Een gratis audit aanbieden kan eveneens direct marketing zijn.

De [Gegevensbeschermingsautoriteit](https://www.gegevensbeschermingsautoriteit.be/professioneel/thema-s/direct-marketing/toestemming-en-rechtmatige-belangen) onderscheidt de AVG-rechtsgrond van toestemming en marketing-/kanaalregels. Bij marketingbezwaar moet verwerking voor dat doel stoppen. De [checklist van de GBA](https://www.gegevensbeschermingsautoriteit.be/publications/checklist-direct-marketing.pdf) is een nuttige voorafgaande controle; een algemene claim van gerechtvaardigd belang vervangt geen kanaalbeoordeling.

Deze eerste versie ondersteunt daarom alleen expliciet vastgelegde routes: officiële aanbestedingsprocedure, gevraagde e-mail, antwoord op inbound en toegestane partnerintroductie. Een publiek e-mailadres wordt nooit automatisch geïmporteerd of toegestaan. TED-publicatie geeft geen marketingtoestemming en is geen uitnodiging om buiten de procedure een pilot te verkopen. Bestek, vragenprocedure, termijnen, toelating en eventueel onderaannemerschap blijven te controleren.

Per kanaal legt de eigenaar de grond, beperkingen, bron en land-/procedurecontrole vast, geldig voor dit dossier en maximaal dertig dagen. Dit is een eigenaarverklaring, geen automatische juridische certificering. De landen BE/NL/FR/DE/LU/IE/GB en bijpassende NUTS-regio's zijn configureerbaar voor ontdekking. Andere landen krijgen geen Belgische vrijstelling; de kanaalregels moeten afzonderlijk worden onderzocht vóór contact. NL/FR/EN/DE zijn voorkeurstalen voor beschikbare brontekst, geen filter op bedrijfsnationaliteit.

Een conceptreview bindt de exacte contenthash aan de actuele leadversie. Zonder kwalificatie, geldig kanaal, actuele deadline en afwezigheid van opt-out is goedkeuring geblokkeerd. Wijzigingen en opt-outs maken oude concepten verouderd. Een opt-out blokkeert ook andere dossiers en nieuwe imports van dezelfde genormaliseerde bedrijfsnaam/landcombinatie of hetzelfde domein. Er is bewust geen knop om een afmelding automatisch op te heffen.

**Er bestaat geen verzendendpoint.** Goedkeuring bereidt handmatige communicatie voor, maar machtigt geen contract, uitgave, publicatie of eindlevering. Werkelijk handmatig verstuurd contact kan achteraf alleen met een actuele goedgekeurde versie en geldig kanaal worden geregistreerd. De app claimt nooit dat zij het heeft verzonden.

## AI, privacy en kosten

De bestaande OpenRouter-gateway, free-only-beleid, budgetten en noodstop blijven intact. Er is geen tweede onbeveiligde AI-route of betaalfallback toegevoegd. De acquisitieworkflow haalt haar beschikbaarheid uit deterministische verwerking, niet uit de beschikbaarheid van een gratis model. Geen prospecttekst wordt automatisch aan de oude, uitsluitend feedgerichte AI-workflow toegevoegd.

- **Gratis OpenRouter:** gratis modelmetadata bewijst geen endpointbeschikbaarheid onder onze privacygrenzen. De eerdere strikte proef gaf een privacy-404. Publieke endpointmetadata alleen certificeert geen combinatie van ZDR, nulprijs en accountrechten. Geen nieuwe productiegeschikte route bewezen en geen generatie met prospectdata geprobeerd. De [providerpolicy](https://openrouter.ai/docs/guides/privacy/provider-logging) maakt duidelijk dat training/retentie per provider verschillen. Geen instellingen versoepeld.
- **Ollama:** lokaal gecontroleerd: geen bereikbaar proces op `127.0.0.1:11434` en geen CLI aangetroffen. Niets geïnstalleerd of gedownload. Een latere lokale adapter kan hetzelfde providercontract gebruiken; stel alleen loopback in, schakel cloudfuncties uit en toets modellicentie, RAM, snelheid en feitelijke kwaliteit. De [officiële FAQ](https://docs.ollama.com/faq) en [cloudinstellingen](https://github.com/ollama/ollama/blob/main/docs/faq.mdx) beschrijven configuratie. Lokale uitvoering is geen automatische AVG- of kwaliteitsgarantie.
- **Redactie:** minimaliseer invoer en verwijder persoonsgegevens/secrets. Openbare of gepseudonimiseerde informatie is niet automatisch niet-persoonlijk; redactie heft het providerbeleid niet op. In deze versie is er geen cloudcontext nodig.
- **Betaald:** eventueel later één begrensde benchmark van een specifiek gekozen model na expliciet akkoord over provider, privacy, bedrag en invoer. Geen activering, kosten of prijs-/kwaliteitsbelofte nu. Eerst aantoonbare tijdwinst boven het sjabloon.

Werkelijke kosten en omzet worden via dezelfde `portfolio.entries` geboekt, gekoppeld aan lead en dienstexperiment. Globaal unieke referenties en bestaande tegenboekingen blijven werken. Geen tweede cashgrootboek. Gemeten menselijke tijd wordt eenmaal gekoppeld aan de CRM én de gedeelde tijdadministratie. De standaard tijdswaardering voor nieuwe dienstexperimenten is €25/uur als expliciete planningsaanname, geen loonbetaling. Automatische milliseconden, menselijke minuten, EUR-cash en AI-kosten in USD blijven gescheiden. Voorbereidingsschattingen worden niet als gemeten tijd geboekt.

## Grenzen en volgende beslissing

De eerste batch bewijst dat ontdekking, bronbewaring, duurzame opslag en conceptbereiding werken. Zij bewijst geen tien commercieel geschikte klanten. De overheid is waarschijnlijk een te zware directe verkooproute voor een startend studentenbureau. Besteed nu geen extra dagen aan aanbestedingsautomatisering. Toets parallel een kleine website-/UX-dienst en één niet-gevoelige procesautomatisering via concrete inboundvraag of toegestane warme introductie; behoud feedcontrole als apart experiment.

Volgende acceptatiegrens: één werkelijk bevestigd probleem, een toegestane contactroute, één gratis afgebakend voorbeeld dat de ontvanger wil zien en vervolgens een betaalde pilot met haalbare volledige marge. Bij geen passende vraag na een kleine handmatig gecontroleerde selectie: bron/propositie wijzigen. Geen ‘gekwalificeerde’ labels produceren om een batchdoel te halen.

Technische grenzen: één lokale gebruiker/proces, geen publieke authenticatie of multiworkerlocks, maximaal 1.000 leadrecords/500 conceptversies, nog geen volledige bewaartermijn-/verwijderingsworkflow of geautomatiseerde wettelijke landenmodule. Minimaliseer persoonsgegevens, verwerk geen gevoelige dossiers en plan verwijdering/retentie vóór verdere schaal. Toekomstige SaaS-verkoop is pas een mogelijke aparte validatie na eigen bewezen acquisitie, levering en winst.
