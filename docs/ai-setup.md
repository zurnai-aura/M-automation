# AI-gateway: lokale setup, grenzen en verificatie

Bijgewerkt 8 december 2026. OpenRouter is de eerste live adapter; mock en latere lokale/alternatieve providers gebruiken hetzelfde `listModels`, `status`, `complete`-contract. Er is één zakelijke conceptworkflow, geen negen autonoom werkende agents.

## Exacte plaats voor de sleutel

Open lokaal het bestand **`/Users/samuel/Desktop/M automation/.env`**. Vul daar de bestaande lege regel in:

```dotenv
OPENROUTER_API_KEY=
```

Plak je werkelijke sleutel direct na het gelijkteken, alleen in dat lokale bestand. Deel hem niet in chat, frontendcode, screenshots of Git. `.env.example` bevat uitsluitend lege placeholders. `.env`, `.env.*` behalve het voorbeeld, en `.local/` worden genegeerd. De backend leest het bestand via Node; de browser krijgt alleen `keyConfigured: true/false`, geen sleutel, prefix of upstream account-ID.

Het bestand is voorbereid zonder credentials te overschrijven. Bewaar een eigen bestaande `.env`; voer niet opnieuw blind `cp .env.example .env` uit nadat je de sleutel hebt ingevuld. Herstart de backend na wijzigingen aan omgevingsvariabelen.

## Veilige standaard

```dotenv
AI_MODE=mock
AI_FREE_ONLY=true
AI_DAILY_BUDGET_USD=0
AI_MONTHLY_BUDGET_USD=0
AI_MAX_REQUESTS_PER_DAY=20
AI_MAX_REQUESTS_PER_TASK=2
AI_MAX_ITERATIONS_PER_TASK=2
AI_MAX_OUTPUT_TOKENS=800
AI_REQUEST_TIMEOUT_MS=20000
```

Mockmodus verstuurt geen prompts, vraagt geen providercredits op en gebruikt een lokale fixturecatalogus. Alleen de expliciete knop **Test verbinding** doet, bij een ingestelde sleutel, read-only controles bij OpenRouter. De synthetische voorbeeldbehoefte staat apart van het zakelijke bewijs- en omzetregister. Mockverbruik wordt apart van liveverbruik geteld; beide creëren geen inkomsten.

Voor livegeneratie zijn bovendien duurzame opslag en een lopende MongoDB-instance vereist:

```dotenv
STORAGE=mongodb
MONGODB_URI=mongodb://127.0.0.1:27017/income_automation_hub
AI_MODE=openrouter
```

Dit is opt-in. De huidige lokale `.env` blijft standaard mock; een ingevulde sleutel schakelt livegeneratie niet automatisch in. Gebruik één API-proces per snapshotdatabase. Twee processen kunnen dezelfde verouderde snapshot overschrijven; distributed budgetlocking is nog niet geïmplementeerd.

De onderstaande configuratie beschrijft de conservatieve legacy Sales-pilot. `AI_FREE_ONLY` is geen globale betaalbevoegdheid meer. De [Universal Runtime](ai-runtime-v2.md) heeft nu een afzonderlijke geïmplementeerde policy-, eigenaargoedkeurings- en reserveringsworkflow voor betaald gebruik. Die staat uit tot een exact budgetbeleid is geconfigureerd en goedgekeurd; alleen een env- of rolwijziging kan geen uitgaven activeren.

## Modelselectie en privacy

De adapter haalt model-ID, pricing, context, modaliteiten en ondersteunde parameters dynamisch uit de [officiële modelcatalogus](https://openrouter.ai/docs/api/api-reference/models/list-all-models-and-their-properties). Een uitvoerbaar gratis model moet een expliciete `:free`-ID hebben, alle gerapporteerde prijsvelden op nul, bekende invoer-/uitvoerprijzen en geschikte tekst-/tokenlimietmogelijkheden. Dynamische routers en onbekende/niet-nulprijzen worden niet als gratis geaccepteerd. Een toewijzing die niet meer aan die voorwaarden voldoet, blokkeert vóór de aanvraag.

Op iedere cloudgeneratie worden nulprijsplafonds, geen providerfallback, geen dataverzameling en ZDR gevraagd; er worden geen tools, websearch, plug-ins, BYOK of server-side agentloops meegestuurd. Zie de [OpenRouter-routingdocumentatie](https://openrouter.ai/docs/guides/routing/provider-selection) en [providerdatabeleid](https://openrouter.ai/docs/guides/privacy/provider-logging). Gratis beschikbaarheid garandeert geen beschikbaarheid onder die privacygrenzen. Bij een privacy-404 stopt de taak of probeert zij uitsluitend binnen haar limiet een andere gecontroleerde gratis route. Er is geen stille versoepeling of betaalde escalatie.

Invoer is beperkt tot geselecteerde openbare of synthetische behoefte-/bewijsrecords. Privé-/vertrouwelijke classificaties worden geblokkeerd; enkele herkenbare credentialpatronen en publieke e-mailadressen eveneens. Dit is **geen volledige DLP of juridische privacybeoordeling**. De eigenaar moet de inhoud en rechten controleren. ZDR/privacyparameters vormen geen garantie van EU-datalocatie of van correcte classificatie door de gebruiker. Mailboxinhoud, contactbestanden, secrets en klantcode worden niet automatisch als context toegevoegd.

Handmatige modelkeuze per rol is mogelijk, inclusief hoogstens twee expliciete gratis fallbacks. Automatische keuze is een transparante capability-/contextheuristiek, geen gemeten kwaliteitsbenchmark. Alleen de Sales Agent heeft nu een conceptworkflow; de overige acht rollen zijn configuratierecords voor latere gevalideerde workflows.

## Verbruik, budget en noodstop

Providerbedragen worden als integer **USD-micro-eenheden** bijgehouden, niet als EUR. Eén dollar is 1.000.000 micro-eenheden. Het [usage-antwoord van OpenRouter](https://openrouter.ai/docs/cookbook/administration/usage-accounting) levert token-/kostengegevens; de gateway slaat de ontvangen aantallen en kosten per poging, taak, agent, inkomstenexperiment en UTC-dag/maand op. De huidige EUR-kasadministratie telt die bedragen niet stilzwijgend als EUR-kosten: expliciete wissel-/reconciliatieregels volgen later.

Een modelpoging wordt vóór verzending duurzaam geregistreerd en telt ook bij een weigering mee voor de lokale aanvraaglimiet. Per taak zijn maximaal de ingestelde pogingen/iteraties toegestaan, met een absolute configuratiegrens van drie. Er is maar één lopende AI-taak tegelijk. Een unieke taak-ID voorkomt dubbel uitvoeren; een herhaald verzoek wordt niet opnieuw gegenereerd. Catalogus- en sleutelcontroles zijn geen modelgeneraties en krijgen hun eigen lokale HTTP-begrenzing.

Alleen bekende, vóór verwerking geweigerde providerstatussen mogen als nulcharge-fout naar een volgend gratis model. Bij time-out, onderbreking, ontbrekende gebruiksdata of onbekend resultaat wordt de poging **uncertain**, met noodstop. Er wordt dan geen nulverbruik verzonnen en niet opnieuw geprobeerd. Een na herstart teruggevonden in-flight poging wordt eveneens uncertain.

De noodstop staat in persistente state, blokkeert nieuw werk en probeert lopende HTTP-aanvragen af te breken. Dat annuleert niet gegarandeerd reeds gestart providerwerk. Eventuele terugkerende gebruiksdata worden nog geboekt; onzekere uitkomsten blijven geblokkeerd. Inhoud uit een gestopte taak wordt niet als nieuw concept vrijgegeven. Hervatten kan pas na afloop/reconciliatie; het omzeilt geen limieten.

Bij een onverwachte niet-nulcharge wordt de charge vastgelegd en de AI gestopt. Voor onzekere pogingen kan de eigenaar via de API daadwerkelijke kosten/tokens en een providerbewijsreferentie registreren. Dit wordt `owner-reconciled` genoemd, niet onafhankelijk geverifieerd. Wis geen logs om een limiet te resetten. Dag-/maandaggregaten blijven behouden bij rol- of serviceherstart. De beheerpagina kan limieten aanscherpen tot de `.env`-bovengrenzen; zij kan geen betaalbevoegdheid toevoegen.

## Eerste nuttige workflow

Via **AI-beheer**:

1. Haal de mode-specifieke catalogus op. Gebruik in mockmodus de duidelijk gemarkeerde synthetische fixture, of registreer eerst een echt openbaar signaal bij een experiment.
2. Selecteer een beperkt behoeftebewijs, classificatie en complexiteit. Bevestig dat geselecteerde context geschikt is voor de gateway.
3. Genereer een intern pilotconcept. De server valideert JSON-structuur, bekende bewijs-ID's en begrensde velden. Prijs €39 voor de huidige feedpilot blijft een server-side hypothese, geen modelgegenereerde of geaccepteerde offerte.
4. Controleer feiten, scope en vragen. Een approval hoort bij de hash van de exacte conceptversie. **Intern goedkeuren** verstuurt niets en machtigt geen contract, uitgave of eindlevering.
5. Meet voorbereidingstijd en correcties tegenover een gewoon sjabloon. Onvoldoende besparing of onbetrouwbare output betekent terugvallen op deterministische voorbereiding, niet méér AI gebruiken.

De syntactische validator bewijst geen feitelijke juistheid. Taken/acceptatiechecks kunnen daarna door de eigenaar worden uitgewerkt; de huidige conceptworkflow heeft geen autonome projectuitvoerder. De kortste klant-/betalingsroute staat in [bedrijfsstrategie](bedrijfsstrategie.md); het [gerichte vervolgonderzoek](ai-business-validation.md) vergelijkt feedherstel, bedrijfsautomatisering en afgebakende websiteverbetering.

## Werkelijke verificatie op 8 december 2026

- Sleutelcontrole geslaagd; publieke catalogus dynamisch opgehaald.
- Strikte gratis routes gaven een privacy-404. Dit is een echte beleidsblokkade, geen succesvolle productie-generatietest.
- Met afzonderlijk expliciet eigenaarakkoord is **één** synthetische test uitgevoerd waarbij de gratis provider de fictieve tekst mogelijk mag bewaren/trainen. Model: `nvidia/nemotron-3.5-lightning:free`; 313 invoer-, 249 uitvoertokens; providerkosten **$0**. Geldig intern concept, geen externe actie of inkomsten.
- Die uitzondering zit alleen in het eenmalige verificatiescript en heeft de normale providerpolicy niet gewijzigd. Gratis beschikbaarheid, prijzen en uitkomsten blijven tijdsafhankelijk.

`scripts/verify-ai.mjs` gebruikt een eigen synthetische proefcontext en een MongoDB-URI uit `AI_VERIFY_MONGODB_URI` of de normale configuratie. Gebruik voor tests een aparte database en nooit tegelijk twee processen op dezelfde snapshotdatabase. Voorbeeld van een **strikte** proef:

```sh
AI_VERIFY_MONGODB_URI=mongodb://127.0.0.1:27017/income_hub_ai_verification npm run ai:verify
```

De test stuurt maximaal één modelpoging en schrijft een gesanitiseerd lokaal resultaat naar de genegeerde `.local/ai-verification.json` bij succes. Het optionele `AI_VERIFY_MODEL` moet opnieuw door de normale gratis selectiecontrole. De test-only schakelaar `AI_VERIFY_SYNTHETIC_RETENTION=true` is uitsluitend voor een afzonderlijk expliciet goedgekeurde synthetische proef, niet voor normale app- of klantcontext. De verleende toestemming voor de uitgevoerde proef is geen toestemming om hem automatisch te herhalen.

Er worden geen betaalde credits gekocht of opgewaardeerd. Accountcredits en sleutellimiet worden read-only en afzonderlijk getoond wanneer de sleutel toegang heeft; ontbrekende balansinformatie blijft onbekend. Providerlimieten zijn onafhankelijk van de lokale limieten; zie [officiële limieten](https://openrouter.ai/docs/api_reference/limits). Geen extra sleutels of accounts aanmaken om beperkingen te omzeilen.
