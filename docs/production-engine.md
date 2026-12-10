# Production Engine — eerste werkende verticale workflow

## Wat de engine daadwerkelijk uitvoert

De productiepagina en `/api/production` maken een synthetisch websiteproject. De engine valideert de briefing, maakt een werkomgeving en taakplan, selecteert een model, verwerkt één begrensde `write_file`-toolactie, schrijft `src/site.json`, bouwt vier HTML-pagina’s en assets, voert bron-/functionele tests uit en maakt een lokaal Git-checkpoint. Succes levert een loopbackpreview, hashes en meetgegevens op. Feedback start een aparte revisie met de vorige broninhoud. Geen snippets die de eigenaar moet kopiëren.

Dit is **templategestuurde websiteproductie**: AI schrijft de gestructureerde inhoud en kiest één van drie goedgekeurde kleurthema’s. De ontwikkelaar heeft renderer, layout, illustratie en tests vooraf gebouwd. Er is geen vrije AI-codegeneratie, vrije shell, dependency-installatie, autonome visuele beoordeling of algemeen softwarebureau. Een geslaagde proef bewijst deze beperkte keten, niet dat ieder klantproject autonoom leverbaar is.

## Lokale setup

Vereist: Node 24, Git, macOS met `/usr/bin/sandbox-exec`, een lokaal geïnstalleerde MongoDB (`/opt/homebrew/bin/mongod`). Buiten macOS of als de isolatieproef niet slaagt, wordt uitvoering geweigerd. `sandbox-exec` is verouderd: stap vóór vrije codegeneratie over naar een gecontroleerde container/VM; Node-permissions zijn op zichzelf geen beveiligingsgrens tegen kwaadaardige code.

1. `npm install` en `cp .env.example .env` uitsluitend bij een nieuwe checkout. Bestaande `.env` niet overschrijven.
2. `npm run db:setup-secure`; lees [databasebeheer](secure-database.md).
3. Alleen na expliciete eigenaarstoestemming voor installatie: `brew install ollama` en start de aparte lokale daemon:

```sh
mkdir -p .local/ollama/models
OLLAMA_HOST=127.0.0.1:11435 OLLAMA_MODELS="$PWD/.local/ollama/models" OLLAMA_NO_CLOUD=1 OLLAMA_NUM_PARALLEL=1 OLLAMA_MAX_LOADED_MODELS=1 OLLAMA_CONTEXT_LENGTH=8192 ollama serve
# Andere terminal:
OLLAMA_HOST=127.0.0.1:11435 ollama pull qwen3:4b-instruct
```

4. Zet lokaal `PRODUCTION_ENABLED=true` en, alleen indien goedgekeurd, `PRODUCTION_LOCAL_FALLBACK_APPROVED=true`. Laat AI-prijzen, budgets, privacy en request-/tokenlimieten intact. AI_MODE=mock blijft de standaard voor de bestaande Sales-workflow; de afzonderlijke productieactie voert bewust live strikt-gratis/lokaal uit.
5. Start **één** API met `npm run dev`, of `npm run build && npm start`. Geen twee API’s naar dezelfde snapshotdatabase. Open `/#production`.
6. Start via de knop of `npm run production:experiment`. Daarna `npm run production:experiment -- --revision`. De CLI wacht begrensd en schrijft alleen een privérapport onder `.local/production/`.

De engine probeert aantoonbaar gratis OpenRouter-modellen met tools, met `data_collection:deny`, `zdr:true`, geen providerfallback en nulmaximumprijzen. Na een bekende privacy-404 wordt gedurende één uur lokaal gekozen; dit verleent geen cloudtoestemming en voorkomt herhaald onbruikbaar verkeer. Bij onzekere cloudkosten: noodstop en reconciliatie, geen fallback. Zonder goedgekeurd/geïnstalleerd lokaal model stopt de taak. Lokale inferentie heeft geen API-prijs; energie, hardware, voorbereiding en correcties zijn geen gratis economische middelen en worden niet als gemeten nul voorgesteld.

## Beveiliging en eigenaarscontrole

- Alleen synthetische context; herkenbare credentials worden afgewezen. Geen echte CRM-/klantdata naar de productieprompt. Zo’n label is geen algemene DLP-garantie.
- Echte projectmappen onder genegeerde `.local/production/projects/<uuid>/revision-N`. Model kan uitsluitend een gevalideerd `src/site.json` schrijven; geen script/extra veld/pad/dependency.
- Subprocessen krijgen geen API-sleutel, databasewachtwoord of complete parent-environment. Een vaste macOS-policy blokkeert netwerk, forking, andere binaries, lezen onder `/Users`/`/Volumes` buiten het project en schrijven buiten het project. Alleen ancestor-metadata is leesbaar om Node op te starten; Node-permissions beperken JavaScript-filesystemtoegang verder tot de projectmap. Dit is geen algemene sandbox voor willekeurige vijandige programma’s.
- Vóór iedere run wordt met vaste probe-code daadwerkelijk EPERM/EACCES/ERR_ACCESS_DENIED geverifieerd voor lezen, schrijven, child-process en netwerk. Een niet-bestaand bestand of geweigerde TCP-connectie wegens afwezige server telt niet als bewijs.
- Alleen vaste build/testcommando’s, geen shellinterpolatie, maximaal twee modelpogingen, acht minuten per run en vijftien seconden per terminalstap; gedeelde AI-limieten/noodstop blijven gelden. Eén actieve run; geen automatische hervatting na restart.
- Privépreview op `127.0.0.1:4310`, capabilitytoken, vaste bestandslijst, geen symlinks, CSP, geen externe calls/formulierverzending. Loopback is geen multi-userauthenticatie: andere processen/gebruikers op deze machine behoren nog tot de hostvertrouwensgrens. Niet tunnelen of publiek hosten.
- Eigenaarreview bindt aan hashes van alle 18 leveringsbestanden. Bronexport vereist goedkeuring, gewijzigde bestanden worden afgewezen; revisies trekken eerdere goedkeuring in. Een lokale eigenaar kan bronbestanden uiteraard al rechtstreeks lezen. Geen automatische goedkeuring door AI.
- De contactpagina valideert invoer en toont een **lokale** samenvatting. Geen e-mail, opslag of offerteaanvraag wordt verzonden; de proef zegt dat uitdrukkelijk.
- Verkoop/lancering van websiteontwikkeling blijft uitgeschakeld. Klantcontact, contracten, uitgaven en finale oplevering blijven eigenaarbesluiten.

## Meetbare resultaten en grenzen

Mongo bewaart runs, taken, events, provider-/modelkeuze, pogingen, tokens, bekende USD-API-kosten, wallclocktijd, isolatiebewijs, build-/testuitvoer, Git-commit, hashes en review. Werkelijk gegenereerde projecten blijven lokaal buiten Git en bevatten eigen package.json, bron, compiler, tests, README en server (`npm run build`, `npm test`, `npm start`, poort 4321).

Browser-QA wordt in deze eerste versie door de ontwikkelassistent buiten de productie-agent uitgevoerd; `browserVerification:pending` betekent dat de engine zelf dit nog niet kan. Geen automatische designscore, omzet of winstclaim. Zie [praktijkproef](production-validation.md). Voor ruimere autonomie ontbreken gecontroleerde browsertools in de engine, vrije codegen onder VM/container, afhankelijkheidsgoedkeuring, projectisolatie over meerdere workers en echte staging/hosting.

Bronnen: [OpenRouter-tools](https://openrouter.ai/docs/guides/features/tool-calling), [Ollama-tools](https://docs.ollama.com/capabilities/tool-calling), [Qwen3 instruct-model](https://ollama.com/library/qwen3:4b-instruct), [Node-permissions en beperkingen](https://nodejs.org/api/permissions.html). macOS-deprecatie is gecontroleerd met de lokale `man sandbox-exec`.
