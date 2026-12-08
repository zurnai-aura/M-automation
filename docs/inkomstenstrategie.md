# Enquête-experiment: van demo naar aantoonbare bijverdiensten

**Scopewijziging 8 december 2026:** dit plan geldt uitsluitend voor de enquêteproef. Het overkoepelende portfolio volgt de [bredere roadmap](roadmap.md) en [15-modellenvergelijking](marktonderzoek.md). Onderzoek en validatie van andere modellen zijn niet afhankelijk van surveyresultaten; de onderstaande survey-prioritering is geen algemene productvolgorde meer.

Bijgewerkt: 8 december 2026. Dit is het uitvoeringsplan voor inkomstenvalidatie, geen voorspelling van opbrengsten. Bedragen en drempels hieronder zijn expliciete rekenvoorbeelden of voorgestelde beslisregels. Er is nog geen echte opbrengst in deze applicatie gemeten.

## Kritisch uitgangspunt

Het product verdient momenteel niets: het toont fictieve gegevens. Een mooi dashboard, een hoge vergoeding per survey en een werkende scheduler zijn geen bewijs van winstgevendheid.

Surveydeelname blijft persoonlijk werk. De mogelijke waarde van deze software zit in minder zoektijd, betere selectie en betrouwbaar betalingsbeheer. Ze kan geen beschikbaar aanbod, toelating of profielgeschiktheid creëren. Meer platformen kunnen meer administratie en afwijzingen betekenen in plaats van meer winst. Zonder betrouwbare, toegestane gegevensbron is een adapter alleen onderhoudslast.

We behandelen surveys daarom eerst als een kleine proef voor actieve bijverdiensten. Schaalbaarheid en passief inkomen zijn niet aangetoond. De [bedrijfsstrategie](bedrijfsstrategie.md) geldt voor het private AI-bedrijfsbesturingssysteem en de commerciële dienstverlening; de Hub zelf is geen SaaS-product voor klanten. Persoonlijk surveygeld valideert geen zakelijke acquisitie- of leveringsketen.

## Wat de officiële bronnen daadwerkelijk onderbouwen

- [Prolific: deelname en tarieven](https://www.prolific.com/participants-how-it-works) noemt een minimum van £6/$8 per uur studietijd en een aanbevolen hoger tarief. Dit is geen EUR-tarief, gegarandeerd effectief uurloon of belofte van een volle werkweek.
- [Prolific: toelating](https://www.prolific.com/participants-frequently-asked-questions) beschrijft verificatie en een wachtlijst. Beschikbaarheid voor een land betekent niet dat een individuele gebruiker meteen wordt toegelaten.
- [Prolific: uitbetaling](https://participant-help.prolific.com/en/articles/445062-how-do-i-cash-out-on-prolific) maakt onderscheid tussen pending en goedgekeurd saldo, met mogelijke beoordeling tot 22 dagen. Het ontvangen bedrag blijft in de oorspronkelijke valuta; een actuele rekeningafschriftwaarde is nodig voor echte EUR-resultaten.
- [AttaPoll: officiële hulp](https://attapoll.com/en-us/help/) beschrijft verschillende vergoedingen en mogelijke diskwalificatie. Geadverteerde tijd en vergoeding alleen zijn dus onvoldoende als basis voor gerealiseerd rendement.

Deze bronnen ondersteunen de genoemde beperkingen. Ze leveren geen persoonlijke Belgische maandprognose. Voor de overige platforms blijft het [integratieonderzoek](platform-research.md) leidend; e-mailuitnodigingen zijn nog geen bewezen toestemming voor een eigen geautomatiseerde koppeling.

## Eerst één meetbare praktijkproef

Voorgestelde omvang: 14 kalenderdagen, maximaal vijf uur actieve deelname/zoekwerk en maximaal twee uur extra softwareontwikkeling aan deze proef. Dit zijn startlimieten, geen veronderstelde beschikbaarheid of reeds afgesproken persoonlijke tijdsbudgetten. Bij voldoende aanbod mikken we op circa 20–30 pogingen; minder pogingen betekent een zwakke steekproef, geen reden om resultaten te verzinnen.

1. Controleer welke bestaande accounts daadwerkelijk toegankelijk zijn, welke valuta ze gebruiken en wat uitbetaling voor die accounts vereist. Accountaanmaak, verificatie en persoonlijke antwoorden gebeuren door de gebruiker.
2. Gebruik eerst één platform waarvoor al toegang bestaat. Prolific is een kandidaat vanwege de transparante studietarieven, niet automatisch de winnaar. Bij een wachtlijst wachten we niet met meten: kies een reeds toegankelijk alternatief. Geen zeven accounts tegelijk verplicht maken.
3. Begin met handmatige registratie van echte gegevens in een apart, leeg real-datarecord. Zolang de app dat nog niet ondersteunt, gebruik een lokaal apart proeflog. Vermeng echte records nooit met demo-inkomsten en gebruik de demo-acties niet voor echte betalingen.
4. Neem tijdens een sessie alleen beschikbare kansen mee. Houd zoekwerk, kwalificatie, deelname en administratie apart bij. Passief wachten telt niet als actieve werktijd, maar het beperkte aanbod blijft zichtbaar als beschikbaarheidsbeperking.
5. Vraag de eerste uitbetaling aan zodra het platform dat toestaat. Controleer ontvangst en eventuele kosten in de betaalrekening; sla geen volledige betaalrekeninggegevens in Git op.
6. Beoordeel na 14 dagen tijdsbesteding en beschikbare kansen. Volg bestaande pending posten binnen het officiële beoordelingsvenster verder op; ontbrekende uitbetaling op dag 14 is niet automatisch verlies of succes. Bouw ondertussen niet verder op onbevestigde omzet.

## Welke gegevens we nodig hebben

Per poging: platform, eigen record-ID, datum, aangeboden native vergoeding/eenheid, geschatte duur, werkelijk bestede minuten, zoektijd, kwalificatie/screenouttijd, administratie, resultaat en eventuele reden van afwijzing. Leg bij onvoltooide sessies geen fictieve nul minuten vast.

Per beloning: submitted, approved, rejected of paid; native bedrag/eenheid; datum; eventuele vervaldatum; uitbetalingsdrempel; bron van de bevestiging. Per uitbetaling: werkelijk ontvangen geld, valuta, eventuele aantoonbare EUR-conversie, wissel-/betaalkosten en welke beloningen hiermee zijn vereffend. Eén uitbetaling kan meerdere surveys bevatten; tel het surveybedrag en de uitbetaling niet twee keer als inkomen.

Punten zonder bekende inwisselwaarde blijven punten. Een cadeaubon is een afzonderlijke niet-contante beloning, gewaardeerd op werkelijk bruikbare waarde en niet automatisch gelijk aan cash. Pending telt niet als ontvangen geld. Ontbrekende data blijven onbekend.

## De cijfers waarop we beslissen

```text
Actieve tijd = zoeken + kwalificatie + succesvolle deelname
              + mislukte pogingen + administratie

Gerealiseerde operationele kasopbrengst = ontvangen geld
              - betaal-/wisselkosten - directe softwarekosten

Gerealiseerde operationele kasopbrengst per uur
              = kasopbrengst / alle actieve uren in de proef
```

Dit is vóór persoonlijke belastingen en vóór waardering van eigen tijd; noem het dus geen besteedbaar netto-inkomen. Belastingen/administratieve verplichtingen moeten vóór opschaling passend bij de eigen situatie worden vastgesteld. Geen belastingpercentage verzinnen of aftrekken zonder onderbouwing.

Rapporteer goedgekeurde maar nog niet ontvangen beloningen apart om kasvertraging te onderscheiden van slechte taakopbrengst. Bij betaling na de proef: reken die terug naar de oorspronkelijke proefgroep, zonder extra gewerkte uren weg te laten of uitkomsten naar andere weken te verschuiven.

Voor economische winst trekken we ook de waarde van eigen deelname-, ontwikkel- en onderhoudstijd af. Gebruik daarvoor een door de gebruiker gekozen tijdswaarde. Een positieve kasopbrengst kan economisch nog steeds verliesgevend zijn.

### Rekenvoorbeelden, geen platformprognoses

| Ontvangen geld na directe kosten | Betaalde deelname | Overige actieve tijd | Werkelijk operationeel rendement vóór belasting |
| -------------------------------- | ----------------- | -------------------- | ----------------------------------------------- |
| €5                               | 30 min            | 30 min               | €5/uur                                          |
| €9                               | 60 min            | 30 min               | €6/uur                                          |
| €12                              | 60 min            | 15 min               | €9,60/uur                                       |

Als een persoonlijk doel bijvoorbeeld €500 per maand is, vraagt een werkelijk gerealiseerd rendement van €5/uur 100 actieve uren. Bij €10/uur zijn dat 50 uren. Deze berekening veronderstelt genoeg aanbod; dat aanbod is nog onbekend. We beloven dus geen maandbedrag op basis van een enkele goede survey.

## Beslisregels na de proef

Voorgestelde minimale operationele opbrengst: €8 per actief uur vóór belasting. Dit is een voorlopig keuzecijfer dat de gebruiker kan aanpassen, geen wettelijk minimum, platformfeit of reeds bewezen haalbaar bedrag.

**Doorgaan met één beperkte integratie** wanneer echte beloningen en tijd voldoende zijn geregistreerd, een uitbetaling aantoonbaar ontvangen is, het gerealiseerde rendement de gekozen drempel haalt en een toegestane metadata-integratie waarschijnlijk genoeg tijd bespaart. Beoordeel ook absolute weekopbrengst en aanbod; een hoog uurcijfer op één taak is onvoldoende. Rapporteer aantallen en observatieperiode bij elke conclusie.

**Beperkt verlengen zonder nieuwe infrastructuur** als de betaling nog in beoordeling is, de proef weinig kansen bevat of de gegevens onvolledig zijn. Benoem onzekerheid expliciet. Geen marketingclaim op basis van een kleine steekproef.

**Stoppen met een platform of nieuwe ontwikkeling pauzeren** als opbrengst structureel onder de gekozen drempel ligt, toegestane integratie ontbreekt, benodigde gegevens niet betrouwbaar zijn of onderhoud meer tijd kost dan het bespaart. Een account op een wachtlijst is geen actieve inkomstenstroom. Geen betaalde tooling aanschaffen om een onbewezen stroom te redden.

## Rendement van de automatisering zelf

De app moet beter presteren dan de eenvoudige werkwijze zonder app. Vergelijk bij voorkeur afwisselende, vergelijkbare sessies met een basiswerkwijze en met hulpmiddelen; registreer aanbod, actieve minuten en ontvangen beloningen. Verschillen tussen dagen kunnen door aanbod komen. Een kleine proef bewijst geen oorzakelijk effect.

```text
Extra waarde per week = extra ontvangen beloningen
                       + bespaarde actieve uren × gekozen tijdswaarde
                       - extra softwarekosten
                       - onderhoudsuren × gekozen tijdswaarde
```

Rapporteer tijdsbesparing en extra cash ook afzonderlijk, zodat een subjectieve tijdswaarde niet als extra bankinkomen wordt gepresenteerd. Tel een bespaard uur niet óók als extra cash, tenzij het aantoonbaar extra betaalde activiteit opleverde.

Voorbeeld: tien extra ontwikkeluren gewaardeerd op €15/uur kosten economisch €150. Als uitsluitend €0,50 per dag extra kasopbrengst wordt gerealiseerd, duurt eenvoudige terugverdiening 300 opbrengstdagen, nog vóór onderhoud en belastingen. Dat is een reden om de ontwikkelinspanning scherp te begrenzen.

## Ontwikkelvolgorde vanaf nu

1. Scheid demo en echte records; voeg minimale handmatige poging-, tijd- en betalingsregistratie toe met duurzame opslag en een export. Geen nieuwe dashboardversiering.
2. Bereken gerealiseerde opbrengst inclusief screenouts/zoekwerk; houd cash, goedgekeurde beloningen, pending en punten apart. Corrigeerbaar betalingsbeheer is nodig vóór echt gebruik.
3. Meet de beperkte praktijkproef. Gebruik bestaande officiële notificaties en handmatige deelname zolang een eigen koppeling niet aantoonbaar nodig/toegestaan is.
4. Bouw hoogstens één metadata-adapter na de economische én toestemmingscontrole. Vergelijk opbrengst en onderhoud vóór toevoeging van een tweede platform.
5. Voeg AI alleen toe als een concrete, gemeten taak met eenvoudige parsing onvoldoende werkt en de extra kosten worden terugverdiend. Nu zijn betaalde AI, cloudhosting en nieuwe abonnementen niet nodig voor deze proef.
6. Blijkt de surveyroute onvoldoende, onderzoek dan eerst één andere legitieme inkomstenhypothese op klantvraag, toelating, kosten en daadwerkelijke betaling. Bouw die niet meteen. Geen vervangende belofte van automatisch inkomen.

De eerstvolgende productmijlpaal is dus **een aantoonbare echte uitbetaling met volledige tijd- en kostenregistratie**, niet een groter getal in de demo.
