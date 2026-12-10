# Local API

Base path: `/api`. No authentication is implemented; the server must remain local. All amounts are integer EUR cents. Mutation requests require `Content-Type: application/json`. Unknown fields and invalid values return 400. Origin/host restrictions return 403. Limits return 429.

| Method | Path                          | Purpose / body                                                              |
| ------ | ----------------------------- | --------------------------------------------------------------------------- |
| GET    | `/health`                     | Health, mock mode and storage backend                                       |
| GET    | `/workspace`                  | Snapshot, computed summary and feature metadata                             |
| POST   | `/automation/run`             | Run enabled mock adapters; body `{}`                                        |
| PATCH  | `/platforms/:id`              | Enable/pause a mock adapter: `{ "enabled": false }`                         |
| PATCH  | `/settings`                   | Partial update: `{ "minHourlyCents": 800, "modules": { "ranking": true } }` |
| POST   | `/opportunities/:id/complete` | Record a local demo completion and pending payment; body `{}`; returns 201  |
| PATCH  | `/payments/:id`               | Record payment receipt: `{ "status": "paid" }`                              |

Modules are `discovery`, `ranking`, and `notifications`, each a boolean. Target range: 0–100000 cents/hour. A scan reports `added`, `duplicates`, `errors` and `scannedAt`. Duplicate completions/payments, expired completions, overlapping scans and disabled discovery return 409.

Error format:

```json
{ "error": { "message": "Survey not found", "requestId": "generated-uuid" } }
```

`GET /workspace` includes `summary` with received and pending cents, available survey count, enabled mock platform count, completed count, time-weighted estimated hourly cents and the ordered available opportunities. `meta` identifies mock mode, persistence and scheduler state. It contains no secrets or credential-presence indicators.

There are no routes for platform login, email access, generated responses, survey submission or paid AI calls.

## Portfolio en onafhankelijke modules

Deze routes staan los van de survey-demo. Bedragen zijn handmatig geregistreerde EUR-cashbedragen exclusief btw. `confirmed` is gebruikersbevestiging, geen bankverificatie. Memoryopslag is tijdelijk; gebruik MongoDB voor echte administratie.

| Method | Path                            | Purpose / body                                                                                                                                 |
| ------ | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/portfolio`                    | Experimenten, leeg startend echt grootboek, tijd, signalen, beslissingen, runs, analyse en opslagmetadata                                      |
| POST   | `/experiments`                  | Nieuwe hypothese: `name`, `hypothesis`, `nextStep`, `reviewAfterDays` (1–90); nul budget, geen automatische module                             |
| PATCH  | `/experiments/:id`              | `stage` (proposed/validating/paused/stopped), `budgetCents`, `hourlyValueCents`; `reason` vereist. Budget geeft geen betaalbevoegdheid.        |
| POST   | `/experiments/:id/evidence`     | `kind` (market-signal/interview/pilot-request), `note`, optionele `sourceUrl`; geen omzetbewijs                                                |
| POST   | `/experiments/:id/time`         | `minutes`, `category`, unieke `reference`, `occurredAt`                                                                                        |
| POST   | `/ledger`                       | `experimentId`, `kind`, `status`, `amountCents`, `currency: EUR`, unieke `reference`, `evidenceRef`, optionele `counterpartyRef`, `occurredAt` |
| POST   | `/ledger/:id/confirm`           | Bevestig pending: `evidenceRef`, daadwerkelijke cashdatum `occurredAt`                                                                         |
| POST   | `/ledger/:id/reverse`           | Volledige correctie van één confirmed-post: unieke `reference`, `evidenceRef`, `occurredAt`                                                    |
| PATCH  | `/modules/:id`                  | `enabled` boolean; onafhankelijke uitvoeringstoggle                                                                                            |
| POST   | `/modules/feed-audit/run`       | `csv` (≤12 KB/200 rijen), `consent: true`; antwoord `{runId,result}` met beperkt auditrapport                                                  |
| POST   | `/modules/portfolio-review/run` | `{}`; deterministische analyse, geen externe actie of fasewijziging                                                                            |
| POST   | `/modules/survey-discovery/run` | `{}`; wrapper rond de behouden mocksurveyengine                                                                                                |

Ledger kinds: `revenue`, `expense`, `refund`, `expense_refund`; `reversal` wordt alleen door de correctieroute gemaakt. Status pending/confirmed. Positieve integer cents, maximaal €1.000.000 per post; expliciete EUR-only grens. Globale transactiereferentie voorkomt dubbele registratie. Geen historie wissen of dezelfde post tweemaal omkeren. API ondersteunt historische datums; de eerste UI-invoer registreert nu. Historische overspend blijft boekbaar en blokkeert toekomstige gekoppelde runs totdat de beleidsgrens passend is beoordeeld.

Tijdcategorieën: discovery, sales, delivery, development, support, survey, admin. Maximaal 1.440 minuten per post; unieke referentie per experiment. `occurredAt` mag niet in de toekomst liggen. Source URLs worden alleen opgeslagen en nooit opgehaald. Geen raw CSV, klantgegevens of secrets in runlogs. Een mislukt moduleproces maakt een failed-runrecord.

De lokale uitvoerder weigert betaalde of externe descriptors (403), disabled/stopped/paused/over-budget uitvoering (409) en meer dan 60 modulestarts per uur (429). Er is nog geen extern approval-/spendendpoint. De oude `/automation/run` en surveyscheduler respecteren de gekoppelde surveybeleidgrens eveneens.

## AI-gateway en interne conceptworkflow

Geen endpoint accepteert een API-sleutel of willekeurige provider-URL. Gebruik de genegeerde root `.env`; zie [AI-setup en privacygrenzen](ai-setup.md). Geen modeltools, mailverzending of betaalde uitvoering.

| Method | Path                         | Purpose / body                                                                                                                                              |
| ------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/ai`                        | Gesanitiseerde configuratie, limieten, modellen, rollen, live/mockverbruik, taken en interne reviews                                                        |
| POST   | `/ai/models/refresh`         | `{}`; mode-specifieke catalogus met prijs/capabilitymetadata ophalen                                                                                        |
| POST   | `/ai/connection`             | `{}`; alleen read-only OpenRouter sleutel-/creditcontrole; geen generatie                                                                                   |
| PATCH  | `/ai/agents/:id`             | `primaryModel` (null = capabilityselectie), `fallbackModels` (max2), `enabled`; elke expliciete keuze moet gecontroleerd gratis zijn                        |
| PATCH  | `/ai/limits`                 | Bestaande `.env`-plafonds aanscherpen: dailyBudgetMicros, monthlyBudgetMicros, maxRequestsPerDay, maxRequestsPerTask, maxIterationsPerTask, maxOutputTokens |
| POST   | `/ai/workflows/pilot-brief`  | experimentId, need, complexity (simple/complex), privacy (public/synthetic), 1–5 evidenceIds, unieke requestId, optioneel maxIterations                     |
| POST   | `/ai/approvals/:id`          | decision (approved/rejected), note; alleen interne conceptreview, geen externe bevoegdheid                                                                  |
| POST   | `/ai/stop`                   | stopped boolean, reason; noodstop of gecontroleerd hervatten                                                                                                |
| POST   | `/ai/attempts/:id/reconcile` | Alleen uncertain: costMicros (USD), inputTokens, outputTokens, evidenceRef; handmatige providerreconciliatie                                                |

AI-bedragen zijn USD-micro-eenheden, geen EUR-cashboekingen. Per-agent en per-experiment aggregaten zitten in de UTC-dag/maandcounters; een poging koppelt deze aan taskId en aangevraagd/gerapporteerd model. Unknown usage blijft onbekend en blokkeert vervolgaanvragen. In-memory opslag is voor mock; live generatie vereist MongoDB. Een herhaalde requestId retourneert 409 in plaats van nogmaals te genereren.

De huidige prompt-/outputvalidator biedt structuurcontrole, geen garantie van waarheid of volledige persoonsgegevensdetectie. Het mockfixturebewijs staat alleen in `ai.demoEvidence`, nooit in de zakelijke marktsignalen of inkomsten. Er zijn negen configuratierollen; uitsluitend sales heeft nu een begrensde interne conceptworkflow.

## Customer Acquisition Engine

All routes retain the local-only access, origin and JSON-body restrictions. `GET /workspace` excludes the CRM. `GET /acquisition` returns prospects, source evidence, runs, drafts, contact preferences, suppression, measured time, services and actual lead-linked cash summaries. All initial CRM arrays are empty; survey fixtures are not prospects.

| Method | Path                                    | Purpose                                                                                                                                                              |
| ------ | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/acquisition/discover`                 | One real bounded TED search: `country`, optional NUTS `region`, `language`, `serviceIds`, `limit` (1–10). No arbitrary expert query or target URL.                   |
| POST   | `/acquisition/leads`                    | Record an actual inbound/referral/public request/website observation with source URL, need, country, language and service. Owner provenance remains explicit.        |
| PATCH  | `/acquisition/leads/:id/qualification`  | Set fit, rationale, next action, optional service/conversion and nonbinding value with basis. Invalidates old drafts.                                                |
| POST   | `/acquisition/leads/:id/contact`        | Record method, specific basis, evidence URL and `countryRuleReviewed: true`; not independent legal verification.                                                     |
| POST   | `/acquisition/leads/:id/opt-out`        | Record reason, propagate company/domain suppression and invalidate drafts.                                                                                           |
| POST   | `/acquisition/leads/:id/drafts`         | Prepare deterministic source-linked concept with selected `kind`; no cloud AI.                                                                                       |
| POST   | `/acquisition/drafts/:id/review`        | `decision`, exact `contentHash`, review `note`; approval requires current qualification/channel/deadline and no opt-out.                                             |
| POST   | `/acquisition/leads/:id/communications` | Record actual manual inbound/outbound history; outbound requires approved current draft and permitted method. Never sends.                                           |
| POST   | `/acquisition/leads/:id/time`           | Record actual `minutes`, `category`, unique `reference`; same entry is linked once to portfolio analytics.                                                           |
| POST   | `/acquisition/leads/:id/cash`           | Record actual EUR `kind`, integer `amountCents`, unique `reference`, `evidenceRef`, `occurredAt` in the shared cash ledger. Existing reversal API corrects mistakes. |

Discovery has a ten-search UTC daily limit and a one-minute cooldown, reserved before the network call. No automatic retries. Procedure deduplication retains owner fields, while an updated official source invalidates old qualification and drafts. Region filtering uses NUTS place of performance; language chooses an available source rendering and does not certify contact preference. A date-only deadline is treated conservatively: same-day/unknown dates are not imported as open leads.

See [setup, privacy, contact rules and limits](customer-acquisition.md). There is no send endpoint, no automatic approval, no mailbox ingestion and no paid AI bypass.

## Production (synthetic only)

- `GET /api/production`: projects, runs, private preview links, limits and synthetic brief.
- `POST /api/production/projects`: `{brief, requestId}` (brief optional), queues one bounded real execution; requires enabled production and authenticated MongoDB.
- `POST /api/production/projects/:id/revise`: `{feedback, cta?, requestId}`; new immutable revision, previous approval revoked.
- `POST /api/production/stop`: `{stopped, reason}`; immediate cancellation signal to active production run.
- `POST /api/production/projects/:id/review`: `{decision: approved|rejected, manifestHash, note}`; exact tested artifact only, owner action.
- `GET /api/production/projects/:id/source`: JSON source bundle of all delivered files, only after owner approval and rehash. No commercial launch permission.

Queued execution returns 202; poll the overview. The separate loopback preview on 4310 exposes only a capability-protected fixed file list and has no API, uploads or email sending. See [production boundaries](production-engine.md).
