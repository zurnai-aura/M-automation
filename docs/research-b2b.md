# Vijf concrete B2B-experimenten

Onderzocht op 8 december 2026. Scope: kleine, controleerbare proposities die later een grotendeels automatische dienst kunnen worden. Geen klanten zijn benaderd, geen betaalde diensten zijn afgesloten en geen klantgegevens zijn opgehaald.

## Leeswijzer en bewijsniveau

**Feit** betekent dat de gelinkte primaire bron de specifieke functionaliteit, prijs, regel of klantcase publiceert. Een leverancierscase is bewijs van geclaimd gebruik van een bestaande oplossing, geen onafhankelijke verificatie van het resultaat of bewijs dat die klant ons wil betalen. Een gepubliceerd tarief bewijst een commerciële categorie; het bewijst geen betalende klanten voor ons.

**Hypothese** omvat onze gekozen niche, prijs, conversie, kosten, tijd tot betaling en onderhoudslast. Die moeten allemaal worden getest. Financiële bedragen zijn scenario's vóór eigen loon, acquisitietijd, belastingen, btw en eventuele betaalfees, tenzij anders vermeld. Winstkansen krijgen geen schijnprecies percentage: daar ontbreekt een persoonlijke verkoop- en retentiedataset voor.

## B2B-1 — Exportaudit voor productfeeds van kleine webshops en bureaus

**Concrete propositie.** Eén door de klant aangeleverde CSV-export van maximaal 1.000 productvarianten controleren op structurele fouten en een herstelkaart met rij/kolom, foutcode en concrete correctiestap leveren. Start met webshops op WooCommerce/Shopify die via een klein bureau voor Google Shopping worden voorbereid. Niet zelf producten aanpassen, advertenties starten of websites scrapen.

**Feiten en bestaande vraag.** [Google Merchant productspecificatie](https://support.google.com/merchants/answer/7052112?hl=en) vereist onder meer consistente prijs, valuta en beschikbaarheid. [Channable beschrijft Good Light en diens klant LESMO3](https://www.channable.com/success-stories/good-light-cuts-cpc-42-europe-channable-css): meerdere sites, meer dan 5.000 producten en handmatig feedbeheer dat foutgevoelig was. Dit is een concreet klantprobleem bij een bestaand commercieel product, niet onze eigen verkoop.

**Concurrentie en tegenbewijs.** [DataFeedWatch](https://www.datafeedwatch.com/pricing) toont momenteel Shop vanaf **$53 per maand bij jaarlijkse facturatie**, met 1.000 SKUs, drie feeds en één shop; de [officiële Shopify App Store-listing](https://apps.shopify.com/datafeedwatch) toont daarnaast **$64 per maand** voor maandbetaling. DataFeedWatch bevat al automatische feedcontrole. [Google Merchant Center heeft zelf een Needs attention-tab](https://support.google.com/merchants/answer/15195499?hl=en). [Channable](https://www.channable.com/pricing) is eveneens een brede gevestigde concurrent. **Een generieke CSV-linter als abonnement is daarom onvoldoende onderscheidend.** De mogelijke ingang is een betaalde, eenmalige, begrijpelijke herstelservice vóór een volledige toolkoppeling, of een intern auditonderdeel voor een bureau.

**Hypothesen en economie.** Test €39 voor één afgebakende audit, later eventueel €29 per maand voor herhaalde exportchecks. Startkosten €0–20 bij lokaal verwerken; directe variabele kosten doel <€2 per audit. Bij €39 minus €2 blijft €37 bijdrage vóór arbeid en vaste kosten; twee uur support of dure acquisitie kan dit alsnog verliesgevend maken. Eerste betaling mogelijk binnen 1–3 weken als een bereikbaar bureau een concreet feedprobleem heeft; dit is geen voorspelling. Een prijs hoger dan een incumbent-abonnement vereist aantoonbaar extra menselijke oplossing, geen alleenstaande foutlijst.

**Automatisering en schaalbaarheid.** Deterministische parsing/validatie is sterk te automatiseren; verkoop, mapping van afwijkende kolommen, interpretatie en klantvertrouwen niet onmiddellijk. Richtdoel na standaardisatie: <15 minuten menselijke behandeling per export. Eenmalige audits zijn geen terugkerende omzet; pas bij betaalde herhalingsvraag een monitor bouwen. Geen automatische GTIN-generatie of productfeitverzinsel.

**Beperkingen en risico.** CSV alleen kan geen actuele landingpage-/checkoutmismatch, alle vereiste categorievelden, Google-goedkeuring of extra omzet aantonen. Labels mogen geen certificering suggereren. Ontvang uitsluitend productdata waar de klant over mag beschikken; verwijder exports volgens afspraak. Verborgen persoonlijke informatie of commerciële marges kunnen alsnog gevoelig zijn.

**Goedkope proef en acquisitie.** Maak één synthetische foutfeed en één duidelijke voorbeeldherstelkaart. Vraag na expliciete toestemming voor klantcontact via warme contacten aan vijf kleine web-/Shopping-bureaus of zij zo'n exportprobleem hebben; geen bulkmail. Bied maximaal drie afgebakende betaalde pilots aan, met gratis voorbeeld op synthetische data. Budget €0 extern en maximaal acht bouwuren vóór eerste koopbewijs.

**Stopregel.** Geen enkele betaalde pilot of concreet koopcommitment na tien relevante gesprekken; of klanten kunnen hetzelfde binnen tien minuten zelf oplossen met bestaande diagnostics; of normale exports vereisen structureel >30 minuten handwerk. Stop dan de losse SaaS-propositie en behoud de linter alleen als gedeeld instrument.

## B2B-2 — Gekwalificeerde aanbestedingsbriefing voor één leveranciersniche

**Concrete propositie.** Een wekelijkse Nederlandstalige kansenbrief voor Belgische schoonmaak-/facilitaire leveranciers die ook nabije EU-opdrachten kunnen uitvoeren: regio, CPV, looptijd, uiterste datum, minimumeisen en expliciete uitsluitredenen. Verkoop tijdsbesparing en selectie; niet een winstgarantie of automatisch ingediend bod.

**Feiten en toegang.** [TED Search API](https://docs.ted.europa.eu/api/latest/search.html) biedt toegang tot gepubliceerde notices zonder authenticatie en noemt commerciële toegevoegde-waardediensten als gebruiksdoel. [TED hergebruikbeleid](https://ted.europa.eu/en/legal-notice) staat, behoudens uitzonderingen, commercieel hergebruik toe. De [TED-uitleg](https://ted.europa.eu/en/about-ted) beschrijft dagelijks duizenden gepubliceerde notices. Dat is reëel inkoopaanbod; niet automatisch voldoende relevante opdrachten voor onze specifieke niche.

**Concurrentie en tegenbewijs.** TED levert zelf [zoekprofielen, alerts en RSS](https://ted.europa.eu/en/help/ted-account). [Tenderlake Monitor](https://www.tenderlake.com/pricing/index) toont voor Europe/UK/Int+ **£546 per maand op maandplan** of **£396 per maand bij jaarlijkse betaling**; dat product bevat bredere databronnen, analyses en teamfuncties. Een kale TED-doorstuurservice heeft weinig betaalwaarde. TED dekt bovendien niet automatisch alle kleine lokale opdrachten; beloof geen volledige Belgische dekking.

**Hypothesen en economie.** Test een betaalde tweeweekse briefing van €10–25, daarna €39 per maand. Directe kleine-volume hosting/doorgifte doel €0–10 per maand. Bij twintig klanten is €780 omzet minus bijvoorbeeld €20 techniek €760 vóór verkoop, selectiearbeid en overige kosten. Zelfs één uur handmatig werk per klant per week maakt dat onaantrekkelijk. Eerste betaling-hypothese 2–4 weken. Niet uit dezelfde publieke notice afleiden dat een leverancier de briefing wil kopen.

**Automatisering en mensen.** Officiële API ophalen, dedupliceren, deadlinebewaking en profielen toepassen zijn goed te automatiseren. Eerste classificatie/mapping en onduidelijke selectie-eisen vereisen menselijke review. Doel is één gedeelde nichelijst met kleine klantfilters, geen maatwerkbidconsultancy. Aanbestedingsbesluiten en indiening blijven bij de klant.

**Goedkope proef en acquisitie.** Haal eerst één beperkte historische periode uit TED op. Laat twee gekwalificeerde leveranciers twintig matches beoordelen. Meet relevante/onbruikbare matches, werkelijk bespaarde minuten en nieuwe versus al bekende kansen. Na contactgoedkeuring: warme introducties via een facilitaire consultant of nichevereniging; geen persoonlijke contactdata van alle notices automatisch als leadlijst gebruiken. Extern pilotbudget €0; bouwtijd maximaal acht uur.

**Stopregel.** Geen betaalbereidheid boven gratis alerts, <70% relevante matches in een handmatig gelabelde set, of onvoldoende maandvolume voor de gekozen niche. De 70% is een voorgestelde kwaliteitsgrens. Bij onvoldoende aanbod niche aanpassen vóór nieuwe techniek; bij herhaald gebrek aan betaling stoppen.

## B2B-3 — Leverings-/uitzonderingsmonitor voor bestaande Peppol-integraties

**Concrete propositie.** Een read-only dagelijkse uitzonderingslijst voor Belgische kleine ERP-/boekhoudintegrators: welke klantfacturen zijn technisch geweigerd, blijven lang onderweg of hebben ontbrekende statusfeedback? Doelgroep is de integrator met meerdere klantdossiers, niet elke freelancer die één factuur verstuurt. Geen nieuw Peppol-accesspoint bouwen, geen facturen wijzigen of automatisch opnieuw uitreiken.

**Feiten en vraag.** De Belgische [overheids-FAQ over B2B-e-facturatie](https://efactuur.belgium.be/nl/FAQ/algemene-vragen-b2b) beschrijft de verplichting voor transacties binnen het toepassingsgebied vanaf 1 januari 2026. Dat is een concrete procesverandering, geen marktgarantie voor onze extra laag. [Billit documenteert statuswebhooks](https://docs.billit.be/docs/retrieving-your-first-e-invoice-statuses) en benoemt vraag van integrators naar bijna onmiddellijke statusinformatie. De [webhookdocumentatie](https://docs.billit.be/docs/webhooks) beschrijft ondertekende berichten en HTTPS; er bestaat dus een officiële technische ingang, mits klantmachtiging en toepasselijke voorwaarden.

**Concurrentie en tegenbewijs.** [Billit-pricing](https://www.billit.eu/en-int/pricing/) toont voor maximaal 25 documenten per maand €7,50 op het maandvoorbeeld en €6,90 op het jaarlijkse voorbeeld, per dossier/onderneming. API/accesspointvoorwaarden kunnen apart zijn: deze prijs is geen door ons geverifieerd wholesale-API-tarief. Goedkope incumbents hebben statusinformatie al; een generieke statusbadge is niet voldoende. Alleen een aantoonbaar cross-dossier probleem rechtvaardigt de extra dienst. Er is hier nog geen specifiek betaalde klant voor onze monitor vastgesteld.

**Hypothesen en economie.** Test één integratorpilot voor €49 eenmalig, daarna €79–149 per maand voor een begrensd aantal dossiers/gebeurtenissen. Directe techniekdoel €5–25 per maand, exclusief accesspoint/API-licenties; die moeten vóór een prijsbelofte schriftelijk worden vastgesteld. Eerste betaling 3–6 weken, afhankelijk van toegang en vertrouwenscontrole. Setup en security kunnen het lage prijsniveau onrendabel maken.

**Automatisering en mensen.** Ingestie, handtekeningcontrole, deduplication en een status-SLA zijn goed te automatiseren. Onboarding, security, valse alarmen en incidenten vragen menselijk werk en mogelijk bereikbaarheid. Geen 24/7-garantie verkopen in een eenpersoonsproef. Technische ontvangst is geen bewijs van juridische juistheid of betaling van een factuur.

**Goedkope proef.** Vraag één bestaande integrator om geredigeerde exports van geweigerde/vertraagde statussen en huidige behandelkosten, na contact- en datatoestemming. Maak eerst lokaal een uitzonderingsrapport; nog geen live webhook, SLA of factuurinhoud opslaan. Test of men daadwerkelijk een betaalde pilot wil, niet alleen nuttig zegt. Bouwbudget maximaal acht uur; uitgaven €0 vóór expliciete goedkeuring.

**Stopregel.** Geen twee terugkerende, niet door bestaande tools opgeloste incidenttypen bij de eerste drie passende gesprekken; geen read-only toegang tegen betaalbare voorwaarden; of geen betalende pilot na zes weken. Verplicht gebruik van Peppol is geen reden om de monitormarkt toch te blijven najagen.

## B2B-4 — Vaste maandrapportage voor kleine tweetalige marketingbureaus

**Concrete propositie.** Een vast pakket van maximaal vijf klantrekeningen: maandelijkse rapportage met correcte KPI-definities, ontbrekende meetdata en NL/FR-samenvatting die het bureau vóór verzending goedkeurt. Start met aangeleverde exports, niet meteen tien platform-API's. De niche is het bureau dat herhaaldelijk tijd verliest aan inconsistentie en gecontroleerde uitleg, niet een nieuwe algemene dashboardtool.

**Feiten en concurrentie.** [AgencyAnalytics-pricing](https://agencyanalytics.com/pricing?currency=USD) toont **$20 per klant per maand bij jaarlijkse betaling**, automatische rapportage, 90+ koppelingen en goedkeuringen. De aanbieder noemt duizenden bureaugebruikers; dat is een leveranciersclaim, geen onafhankelijk gecontroleerd aantal betalende accounts. Op dezelfde pagina staat een genoemde klanttestimonial. Bestaande tools maken dit een sterk verzadigde markt. Een nieuwe grafiek of AI-paragraaf is geen onderscheidend aanbod; commerciële waarde moet zitten in aantoonbaar minder correctiewerk of domeinspecifieke interpretatie.

**Hypothesen en economie.** Test €99 voor één handmatig gecontroleerd maandrapport, of €149 per maand voor maximaal vijf duidelijk begrensde exports. Directe techniek €0–15 per maand bij lokale deterministische verwerking; betaalde connectorlicenties apart doorrekenen. Bij vijf klanten × €149 = €745 omzet. Twintig uur handmatige maandelijkse toelichting zou een productisering aantasten. Eerste betaling 1–3 weken via een bestaand bureaucontact is mogelijk, maar een onbekende aanbieder kan veel langer nodig hebben.

**Automatisering en mensen.** Tabellen normaliseren en rapporten opmaken kunnen >80% van een gestandaardiseerde uitvoerflow beslaan; dat percentage is een engineeringdoel, geen gerealiseerde besparing. KPI-betekenis, attributie, aanbevelingen en elke externe verzending hebben review nodig. AI mag ontbrekende resultaten niet invullen.

**Goedkope proef en acquisitie.** Eén opt-in bureau levert twee geredigeerde historische exports. Meet totale reconcilieertijd en reviewfouten versus hun bestaande werkwijze. Vraag betaling voor één afgebakend rapport vóór nieuwe connectors. Maximaal zes bouwuren, €0 extern. Toegang tot Analytics/Ads vereist klantmachtiging; een rapport betekent geen toestemming om campagnes te wijzigen.

**Stopregel.** Geen minstens één uur maandelijkse aantoonbare besparing per pakket, geen betaalde pilot na tien relevante gesprekken, of klantspecifieke eisen verhinderen één sjabloon. Kies in dat geval geen algemene rapportage-SaaS; eventueel beperkte service houden met expliciete uurprijs.

## B2B-5 — Voorbereiding van betalingsopvolging voor kleine B2B-groothandels

**Concrete propositie.** Een wekelijkse lijst van vervallen facturen, aantoonbare datakwaliteitsproblemen en concept-herinneringen voor Belgische B2B-groothandels met terugkerende debiteuren. De klant keurt berichten en escalaties goed; geen automatische juridische dreigementen, betwiste vorderingen, incasso of betalingen.

**Feiten en bestaande betalende categorie.** [Chaser-pricing](https://www.chaserhq.com/chaser-detailed-pricing-breakdown) toont Compact vanaf **€239 per maand** op maandbetaling voor de betreffende omzetcategorie. [De officiële Love Brands-case](https://www.chaserhq.com/lovebrands-user-case-study-brochure) beschrijft een modegroothandel en claimt meer dan vijftien uur wekelijkse besparing. Dit onderbouwt dat bestaande bedrijven zo'n probleem met commerciële software aanpakken; de besparing is een vendorcase en niet overdraagbaar op onze klant.

**Hypothesen en economie.** Test €99 voor een gecontroleerde achterstallige-postenaudit en daarna €99–199 per maand binnen strak gekozen volume. Directe techniekdoel €0–15 per maand, exclusief boekhoudconnectoren. Eerste betaling-hypothese 2–6 weken. Geen percentage van geïncasseerd geld voorstellen voordat wettelijke/contractuele gevolgen en toerekening zijn onderzocht. Openstaand geld bij onze klant is niet onze omzet; alleen de werkelijk ontvangen servicefee telt voor het Hub-portfolio.

**Automatisering, risico en concurrerende alternatieven.** Groeperen, ouderdom, interne signalen en concepten zijn sterk te automatiseren. Reconciliatie van betalingen, conflicten, verkeerde ontvangers en klantrelaties blijven mensenwerk. Factuur-/contactdata vragen passende verwerkersafspraken, bewaring, toegangscontrole en beveiliging; zie [EU-kader voor gegevensbescherming](https://commission.europa.eu/law/law-topic/data-protection/legal-framework-eu-data-protection_en). Juridische beoordeling vóór externe reminders of incasso. Bestaande boekhoudpakketten hebben vaak al herinneringsflows; een losse kloon is onvoldoende.

**Goedkope proef en stopregel.** Begin met één door de klant aangeleverde geredigeerde ouderdomslijst en demonstratie op fictieve contacten; geen berichten verzenden. Onderzoek bij vijf passende bedrijven of een bestaande instelling het probleem al oplost. Stop bij ontbrekende datakwaliteit/voorwaarden, geen betaald auditcommitment na tien gesprekken of voortdurend handmatige betaalreconciliatie die het abonnement opslokt. Dit is door financiële data en reputatierisico niet de beste eerste autonome module.

## Onderlinge rangschikking

Dit is een oordeel voor dit kleine team zonder bewezen distributie, geen statistische succeskans. Elk criterium 1–5, hoger gunstiger; gelijke gewichten. Criteria: probleem/koopbewijs in de categorie, automatiseerbaarheid, lage proefkosten, bereikbare acquisitie en beheersbaar risico. De score mag nooit een betaald experiment vervangen.

| Rang | Propositie                                      | Vraagcategorie | Automatisering | Goedkope proef | Acquisitie | Risico beheersbaar | Totaal /25 |
| ---- | ----------------------------------------------- | -------------- | -------------- | -------------- | ---------- | ------------------ | ---------- |
| 1    | Productfeed-audit als service/agencygereedschap | 4              | 4              | 5              | 3          | 4                  | 20         |
| 2    | Gekwalificeerde niche-aanbestedingsbriefing     | 4              | 4              | 5              | 2          | 4                  | 19         |
| 3    | Vast bureau-rapportagepakket                    | 4              | 4              | 4              | 2          | 3                  | 17         |
| 4    | Peppol-uitzonderingsmonitor                     | 4              | 4              | 3              | 2          | 2                  | 15         |
| 5    | Betalingsopvolging voorbereiden                 | 4              | 3              | 4              | 2          | 1                  | 14         |

**Aanbeveling.** Productfeedcontrole is de goedkoopste eerste tastbare demonstratie op geautoriseerde data, maar een kale linter verdient nog geen plek als zelfstandige abonnementenbusiness. Vereis een betaalde herstelpilot en herhaalvraag vóór uitbreiding. Tenderbriefings hebben de schoonste officiële data-ingang; generieke alerts verliezen het van gratis TED. Peppol kent een concrete verplichting en API, maar geen bewezen gat voor onze extra laag; beveiliging en incidenten maken dit zwaarder dan het op het eerste gezicht lijkt.

Voor €5.000 operationele maandbijdrage zijn bijvoorbeeld bij €39 abonnement en €4 variabele kosten minstens 143 actieve klanten nodig, zelfs nog vóór vaste kosten, support, acquisitie en arbeid. Bij €149 en €20 variabele kosten zijn het 39. Dit zijn rekenkundige ondergrenzen, geen haalbaarheidsvoorspellingen. Hoge automatisering van levering lost klantenwerving, opzeggingen en verantwoordelijkheid niet op.
