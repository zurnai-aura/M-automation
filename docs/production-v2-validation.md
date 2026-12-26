# Praktijkvalidatie van de maatwerkwebsiteworkflow

De lokale proef gebruikt een fictieve briefing, het geïnstalleerde Ollama-model en een beleid met nul API-budget. De engine schrijft HTML, CSS en JavaScript naar een private projectmap. Pas na de build en onafhankelijke Chromium-controles op desktop en mobiel kan de versie naar eigenaarreview.

## Wat de eerdere metingen lieten zien

Op 10 december 2026 eindigde de bouwbrief zonder geverifieerde website. Het Ollama-serverlog registreerde bij de laatste poging 4.096 gegenereerde tokens en HTTP 500. De API ontving geen bruikbare toolrespons of tokenafrekening. De runtime registreerde daarom onvolledig tokengebruik. Ook voor de restaurant- en automatiseringsbrief ontbrak toen een geverifieerde maatwerkoplevering.

De lokale workflow vraagt nu eerst HTML, dan CSS en vervolgens JavaScript. Een tussenstap registreert welke bestanden nog ontbreken. De verifier start zodra de drie bronnen bestaan. Bij een revisie kopieert de engine de vorige geverifieerde bronbestanden naar een nieuwe werkmap. Een gerichte wijziging behoudt daardoor de andere bestanden en de oorspronkelijke versie.

Een eerste restaurantproef met deze opsplitsing schreef HTML en CSS. De derde stap liep vast op de conservatieve contextlimiet. Voor lokale taken selecteert de workflow nu de relevante bronbestanden per stap. Bij het schrijven van JavaScript krijgt het model de DOM waarmee het moet werken. De contextlimiet en het uitgavenbeleid blijven van kracht.

## Bouwproeven van 13 december 2026

Bij de eerste poging na de opsplitsing ontving de engine HTML en CSS. De JavaScript-aanroep eindigde na 4.096 uitvoertokens met HTTP 500. De drie aanroepen samen namen 209 seconden in beslag. De afgebroken aanroep leverde geen tokenafrekening op.

De lokale adapter kan voor één begrensd bronbestand nu de broncode rechtstreeks ontvangen. De engine bindt het resultaat aan het vooraf geselecteerde pad en laat het door de bestaande bestandstool valideren. Afgekapt antwoordmateriaal wordt niet geschreven. Bij de volgende bouwproef schreef het model zelf alle drie bestanden, waarna de build en de browser daadwerkelijk draaiden. Na 65 seconden waren er 14 van 15 geslaagde controles, waaronder de exacte titel, navigatie, het lokale contactformulier en het mobiele menu. Op 390 pixels was de pagina te breed. De eerstvolgende reparatie paste niet in het contextvenster. Meting: drie lokale aanroepen, 2.924 invoertokens, 2.042 uitvoertokens, USD 0 aan API-kosten.

De reparatiestap krijgt bij uitsluitend horizontale overflow nu de bestaande CSS en de concrete QA-fout. De eigenaar beslist afzonderlijk over levering.

### Eerste geslaagde basisversie

Bij een nieuwe uitvoering voor de fictieve bouwfirma Veldwerk Bouw slaagden alle 15 browsercontroles. De drie bronbestanden kwamen van het lokale model. De engine produceerde de build, een private preview en beide screenshots in 64,5 seconden met drie aanroepen, 2.954 invoertokens, 2.428 uitvoertokens en USD 0 API-kosten. Er waren nul handmatige ingrepen binnen deze uitvoering. Deze run had geen CSS-reparatie nodig en bewijst dus geen succesvol autonoom herstel van de eerdere overflow.

De gevraagde vervolgrevisie werd vóór inferentie geblokkeerd omdat de geselecteerde context niet binnen de lokale modelgrens paste. De oorspronkelijke website bleef beschikbaar. De desktoppagina toont generieke projectkaarten, weinig zichtbare diensteninhoud en na formulierinteractie zowel een fout- als een succesmelding. De functionele controles zijn onvoldoende om levering aan een klant goed te keuren.

Volgende stap: splits ook revisies op per bestand, test dat de vorige formuliermelding verdwijnt en beoordeel de zichtbare inhoud tegen de briefing. Herhaal daarna de restaurant- en automatiseringsproef voordat betrouwbaarheid of verkoopbaarheid wordt geclaimd.

## Eerste geverifieerde revisie van Veldwerk Bouw

Op 13 december 2026 wijzigde de lokale engine de hoofdtitel naar “Sterke plannen. Heldere afspraken.” en gaf hij elk van de drie diensten een eigen zichtbare tussenkop en toelichting. Na het eerste browserbezoek herstelde hij het formulier in een afzonderlijke JavaScript-stap. De browser testte achtereenvolgens een leeg formulier, geldige invoer en een ongeldig e-mailadres. Zowel de oude foutmelding als de oude succesmelding verdween bij de passende overgang.

Revisie 6 slaagde voor 20 controles op desktop en mobiel. De geslaagde uitvoering duurde 29,1 seconden, met twee lokale modelaanroepen, 1.450 invoertokens, 977 uitvoertokens en USD 0 API-kosten. Er waren eerder twee mislukte reparatieproeven en een onderbroken uitvoering tijdens ontwikkeling. De 29,1 seconden omvatten die eerdere pogingen en ontwikkeltijd niet. Het project wacht op eigenaarreview. Op het screenshot zijn de diensten leesbaar, maar de projectkaarten bevatten nog generieke voorbeeldinhoud.

Herhaal voor een bestaand geverifieerd project met `node scripts/benchmark-production-v2.mjs --one=construction --revise=<project-id>`. Deze modus bewaart het resultaat per taak en behoudt het eerdere basisrapport. Volgende validatie: een ander bedrijfstype, met een visuele of rekenkundige wijziging die onafhankelijk beoordeeld kan worden.

## Reproduceren

Start de lokale API, de beveiligde MongoDB en de lokale Ollama-server zoals beschreven in [de runtimehandleiding](ai-runtime-v2.md). Met het lokale nulbudgetbeleid actief:

```sh
node scripts/benchmark-production-v2.mjs --one=construction
```

Dit commando vraagt bij een geslaagde basisversie ook één revisie aan. De volledige metingen en eventuele private preview staan lokaal in `.local/production-v2/benchmarks.json`. API-kosten zijn afzonderlijk van elektriciteit, hardware, ontwikkeltijd en eigenaarreview. Functionele browserchecks meten geen esthetische kwaliteit.

## Forma Flow, 21 december 2026

De lokale engine bouwde een fictieve prijsindicatie en wijzigde de hoofdtitel en het websitetarief. De basisversie en revisie 3 slaagden elk voor 25 Chromium-controles, inclusief acht prijsberekeningen per versie. Een aparte regressietest wijzigde het automatiseringstarief opzettelijk en detecteerde alle vier foutieve bedragen.

| Aantal en optie | Website vooraf | Website na revisie | Automatisering in beide versies |
|---|---:|---:|---:|
| 1 | €750 | €900 | €950 |
| 2 met support | €1.620 | €1.920 | €2.020 |
| 2 zonder support | €1.500 | €1.800 | €1.900 |
| 10 met support | €7.620 | €9.120 | €9.620 |

De basisversie duurde 71,7 seconden met vier lokale modelaanroepen. De geslaagde revisie duurde 30,6 seconden met twee aanroepen. Beide kostten USD 0 aan API-gebruik. De tijden sluiten eerdere mislukte pogingen en ontwikkeltijd uit. Eerdere versies misten bedieningselementen of faalden op mobiel. De eerste tariefrevisie maakte een syntaxfout bij de supportoptie.

Bij deze lokale revisie verifieert de engine de voorgestelde prijsregel en past alleen de unieke oude prijs in het oorspronkelijke script aan. Bij meerdere mogelijke bedragen weigert de stap de wijziging. De JavaScript-diff bevestigde dat alleen 750 naar 900 veranderde. Deze aanpak vereist een herkenbare numerieke constante. Hij is nog niet gevalideerd voor externe prijstabellen of meerdere valuta.

De desktopweergave toont een kaal getal, aaneengesloten navigatielinks en losstaande opsommingstekens. Voor een commerciële proef zijn ook expliciete euro-opmaak, zichtbare uitleg over de eenmalige supportbijdrage, controle op ongeldige aantallen en een ontwerpbeoordeling nodig. De proef verstuurt geen aanvragen.

Reproduceren via `node scripts/benchmark-production-v2.mjs --one=service` met de lokale configuratie uit de runtimehandleiding.

## Maison Serein, 21 december 2026

De restaurantproef gebruikt een herbruikbare vormgeving met een lokaal gegenereerd project per uitvoering. De briefing bevat de vier gerechten en hun ingrediënten. Ollama levert de titel en de HTML voor de gangen. De engine controleert die invoer en combineert ze met een vooraf ontworpen pagina, eigen typografie, navigatie, formulierlogica en een vooraf met ImageGen gemaakte gerechtfoto. De eigenaar kan het resultaat als zelfstandige site beoordelen. Deze meting bewijst geen vrije ontwerpgeneratie door het lokale model.

Bij de eerste visuele beoordeling brak de titel onhandig af en pasten de voorgestelde ingrediënten onvoldoende bij de foto. De definitieve uitvoering gebruikte een compactere titel, een expliciete ingrediëntenlijst en meer ruimte tussen formulierlabels en focusranden. De revisie wijzigde de titel en vergrootte de ingrediënten op mobiel van 16 naar 18 pixels. De engine testte de afbeelding, vier zichtbare gangen, de link naar de aanvraag, validatie, navigatie en schermbreedte.

| Uitvoering | Geslaagde controles | Tijd | Lokale modelaanroepen |
|---|---:|---:|---:|
| Basis | 20 van 20 | 8,43 s | 1 |
| Revisie | 20 van 20 | 8,35 s | 1 |

De lokale modelaanroepen kostten USD 0 aan API-gebruik. De meting omvat geen ontwerpwerk, beeldgeneratie, eerdere proeven, stroom of visuele review. Beide screenshots zijn handmatig beoordeeld. De aanvraag is een lokale demonstratie. Voor gebruik door een restaurant ontbreken nog bevestigde openingstijden, prijzen, echte beelden en een koppeling met de beschikbaarheid en het reserveringssysteem.

Reproduceer met `node scripts/benchmark-production-v2.mjs --one=restaurant`. Als er een mislukte lokale proef van dezelfde soort zonder geverifieerde versie bestaat, gebruikt het script een nieuwe genummerde map binnen dat project. Eerdere pogingen blijven bewaard. De lokale projectlimiet blijft gelden.

## Ontwerpen vanuit een vrije briefing, 21 december 2026

Open in AI-infrastructuur het formulier **Website uit een briefing**. Geef een fictieve bedrijfsnaam, sector, titel, drie diensten en de gewenste uitstraling op. Eigen tekst per onderdeel is optioneel. Start met een goedgekeurd lokaal beleid en Ollama. De aanvraag naar `POST /api/ai/runtime/design` gebruikt uitsluitend lokale verwerking. Het ontwerp en de gegenereerde bronbestanden staan in de private projectmap. De eigenaar beoordeelt het resultaat.

Dezelfde componenten en ontwerpregels leverden drie verschillende pagina's. Ollama kiest de compositie, het beeld, de typografie, het palet, de vorm van knoppen en foto's, de volgorde van secties en de presentatie van diensten. De engine combineert die keuzes tot HTML, CSS en JavaScript. Er zijn twee vooraf met ImageGen gemaakte beelden beschikbaar. Zonder passend beeld kan de engine een typografische pagina maken. Het formulier controleert gegevens lokaal.

| Fictieve briefing | Gekozen ontwerp | Tijd laatste proef | Controles |
| --- | --- | ---: | ---: |
| Studio Lijn | Breed architectuurbeeld, neutraal palet, schreefloos | 28,5 s | 42/42 |
| Atelier Linde | Boeket naast de tekst, donkergroen, schreefletters | 8,3 s | 42/42 |
| Helder | Gecentreerde typografie, kobaltblauw, zonder foto | 9,4 s | 42/42 |

Chromium controleert onder meer het contrast van de hoofdknop, regels in de titel, minimale hoogte van bedieningsknoppen, beeldweergave en horizontale overflow op 320, 390, 820 en 1440 pixels. De eerste lange titel van Helder paste onvoldoende op mobiel. De engine mat passende lettergroottes, schreef CSS met 36 px bij 390 px en 30 px bij 320 px en bouwde en testte opnieuw. Per modelstap is één gerichte CSS-correctieronde mogelijk. De bestaande model- en tijdslimieten begrenzen verdere pogingen. Voor mislukte concepten blijft ruimte in de administratie met maximaal 50 projectrecords en 25 actieve of reeds geverifieerde projecten bij nieuwe maatwerkprojecten.

Eerdere proeven met volledig gegenereerde tekst leverden dubbele diensttitels op. De browsercontrole signaleerde dat, waarna het model de teksten herschreef met behoud van de vormgeving. Ook na die stap kwamen taalfouten voor. De drie eindproeven gebruikten daarom vooraf geredigeerde teksten. Elke eindproef gebruikte één lokale modelaanroep en USD 0 API-budget. Ontwikkeltijd, voorafgaande proeven, beelden, energie en redactie vallen buiten deze meting. De schermcontroles geven geen oordeel over feitelijke juistheid, merkfit of taalniveau. Menselijke eindcontrole blijft nodig.

## Lokale beeldbeoordeling op drie bestaande ontwerpen

Qwen3-VL 4B zag op volledige pagina's drie keer geen verschil ondanks gewijzigde beelden. Daarom kreeg de vergelijking bij knopwijzigingen ook uitsneden. Na een gemiste wijziging bij Studio Lijn zijn daar de exacte knopmaten uit Chromium aan toegevoegd.

| Synthetische proef | Laatste duur | Uitkomst | Browserchecks |
| --- | ---: | --- | ---: |
| Studio Lijn | 16,5 s | Mobiele hoofdknop van 181 × 55 naar 351 × 58 CSS-pixels bij 390 px schermbreedte | 42/42 |
| Atelier Linde | 20,2 s | Bredere mobiele knop gekozen op basis van uitsneden, vóór toevoeging van metingen | 42/42 |
| Helder | 27,5 s | Typografische wijziging onbeslist, origineel hersteld en opnieuw getest | 42/42 |

Per laatste uitvoering twee lokale modelaanroepen, USD 0 API-kosten en geen handmatige aanpassing tijdens de uitvoering. Dit sluit ontwikkeling, eerdere pogingen, energie en eindcontrole uit. De beoordelaar verwart soms grootte met contrast en ziet subtiele typografieverschillen over het hoofd. Beide gekozen varianten betroffen dezelfde soort wijziging. Deze proef toont geen aantoonbare conversiewinst of algemene ontwerpkwaliteit aan.

## Conceptvergelijking met vaste merkeisen

In een eerste proef verschoof Studio Lijn van neutraal naar groen en kwam bij Atelier Linde het boeket onder de tekst. Daarom kan de eigenaar voortaan kleur en fotopositie vastzetten. Ook zonder vaste kleur behoudt het alternatief het palet van de basisversie. Bij de bestaande tekstwebsite Helder herstelde de engine een te lange kop in het alternatieve ontwerp met gemeten lettergroottes. De visuele beoordelaar herkende de dienstenindeling verkeerd en het origineel bleef behouden.

De eindproef gebruikte twee nieuwe synthetische projecten, vooraf geredigeerde teksten en lokale beelden. De tijden omvatten de eerste generatie en de conceptvergelijking.

| Project | Merkeisen | Alternatief | Tijd | Eindcontrole |
| --- | --- | --- | ---: | --- |
| Studio Lijn | Neutraal, brede foto | Gecentreerde kop en dienstenkolommen | 40,9 s | 42/42 |
| Atelier Linde | Donkergroen, foto naast tekst | Foto rechts, schreefloos en dienstenkolommen | 36,3 s | 42/42 |

Per project drie lokale modelaanroepen, USD 0 API-gebruik, exclusief voorbereiding, energie en eigenaarscontrole. Beide alternatieven haalden de technische controles. In beide gevallen wees Qwen3-VL 4B de verkeerde desktopversie met dienstenkolommen aan. De engine negeerde het oordeel, herstelde het origineel en testte opnieuw. De vier private vergelijkingsbeelden waren bereikbaar. De proef onderbouwt automatische variatie en technisch herstel. Autonome esthetische selectie is onvoldoende betrouwbaar. Test vervolgens herkenning op afzonderlijke uitsneden van de dienstensecties, met gewisselde volgorde en een onafhankelijke menselijke beoordeling.

## Controle van de beeldvolgorde

Chromium meet de posities en afmetingen van de drie diensten op 1440 px. Een extra controle wijst overlappende of onduidelijke indelingen af. Bij de eerste proef met twee losse afbeeldingen koos Qwen3-VL 4B bij Studio Lijn telkens A, ook na omwisselen. Bij Atelier Linde was de modeluitvoer onvolledig en bleef de vorige versie beschikbaar.

De tweede proef gebruikte één beeld met links A en rechts B. Elke helft bevat een uitsnede van de diensten boven de desktop- en mobiele weergave. De engine verwisselt beide helften voor de laatste modeloproep. De twee bestaande synthetische projecten gebruikten ieder drie lokale oproepen met USD 0 API-kosten. Tijden gelden voor de laatste revisie, exclusief eerdere proeven, engineering, hardware, energie en menselijke controle.

| Project | Voorkeur in volgorde van de beoordelingen | Indeling juist | Technische controles | Tijd |
| --- | --- | --- | --- | --- |
| Studio Lijn | B, daarna A | 2/2 | 43/43 | 28,9 s |
| Atelier Linde | A, daarna B | 2/2 | 43/43 | 28,0 s |

Beide alternatieven zijn geselecteerd voor eigenaarscontrole. Beide hadden dienstenkolommen. De proef sluit een systematische voorkeur voor kolommen niet uit. De controlevraag over kolommen kan die voorkeur zelf beïnvloeden. Test daarom vervolgens met onafhankelijke menselijke voorkeuren en andere visuele verschillen. Controleer bij Atelier Linde vooral of de schreefloze titel nog past bij de gevraagde klassieke uitstraling.

## Vrije HTML en CSS voor drie fictieve bedrijven

De lokale taalmodellen kregen een briefing, drie dienstnamen, geredigeerde dienstteksten en een korte bedrijfstekst. Er is geen specifieke HTML of CSS per bedrijf meegegeven. De host voegde onder andere de interacties, metadata, veiligheidsregels en gerichte correcties toe. De twee foto's kwamen uit de bestaande beeldbibliotheek. Qwen3 4B Instruct schreef HTML en CSS. Qwen3-VL 4B beoordeelde de eerste technisch geslaagde screenshots. De daaropvolgende technische hercontrole gebruikte geen model.

| Proef | Gegenereerde opening | Laatste generatie | Lokale hercontrole | Eindresultaat |
| --- | --- | ---: | ---: | --- |
| Kader | Kop, contactlink en brede architectuurfoto binnen een artikel | 56,3 s | 2,1 s | 23/23 |
| Tijm | Beeld en titel in een grid, op mobiel gestapeld na herstel | 69,5 s | 4,9 s | 23/23 |
| Spaak | Titel in de navigatiebalk en een CSS-illustratie zonder foto | 98,6 s | 3,2 s | 23/23 |

De tijden zijn afzonderlijke uitvoeringen. De totaalkosten over de ontwikkeling omvatten 38 lokale modelaanroepen en USD 0 aan API-gebruik. De runtime registreerde tien generatietaken en vijf technische hercontroles. Zeven generatietaken en twee hercontroles eindigden met een fout, inclusief eerdere ontwikkelversies. Dit is geen representatieve steekproef van de uiteindelijke versie. Engineering, tekstredactie, lokaal energieverbruik, hardware en eigenaarscontrole zitten niet in de API-kosten.

De proeven brachten problemen aan het licht met dubbele hoofdtitels, ontbrekende formuliermarkeringen, CSS-bronnen, een gekopieerde stijlinstructie en een ongefundeerde prijsbelofte. De eindproeven gebruikten daarom geredigeerde tekst. Bij Spaak corrigeerde het model mobiele overloop. De opslag mislukte doordat fotoverwijzingen tussen projecten werden gedeeld. Na isolatie van de bestandslijsten zijn de bronbestanden opnieuw gebouwd en getest. De oudere dubbele fotovermelding wordt alleen geaccepteerd als de exacte oude hash met de huidige bestanden reproduceerbaar is.

De eerste controles misten een woordbreuk in de titel van Tijm. Chromium meet nu tekstregels per woord. De reparatie zette de smalle tweekolomsweergave om naar een gestapelde opening. Het woord bleef heel bij de visuele hercontrole. De contactlinks van de drie eindversies werkten op 1440 en 390 pixels. De previews blijven lokaal en vereisen goedkeuring.

**Ontwerpoordeel.** De drie openingsstructuren verschillen. Alle drie gebruiken gecentreerde hoofdtitels en verticaal gestapelde diensten. Kader mist de gevraagde asymmetrie. Tijm heeft een passende kleurstelling, maar mist de gevraagde boog en de foto staat links. Spaak toont een eenvoudige oranje ring in plaats van een overtuigend geel wiel. De AI-kritiek herhaalde algemene opmerkingen over tekstgrootte. Deze resultaten zijn bruikbaar als eerste concepten. Toets verder op trouw aan de briefing en typografische variatie voordat deze workflow commercieel wordt aangeboden.
