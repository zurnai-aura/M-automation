# Income Automation Hub

## Universal AI Runtime / Production V2

The [new shared runtime](docs/ai-runtime-v2.md) supports task-based privacy, explicit owner-approved paid budgets, endpoint-aware routing/reservations, approved tools and persistent execution loops. The custom client-code workflow writes actual HTML/CSS/JavaScript and runs its **own Chromium QA**. Paid inference remains disabled; the first passing local build and the outstanding revision failure are recorded in [the V2 report](docs/production-v2-validation.md). No commercial service launch is authorized.

Open [AI infrastructure](http://localhost:5173/#infrastructure). Read the setup and owner-key instructions before approving any policy. The existing template route remains a separate fast option.

De [shortlist met tien kleine Belgische bedrijven](docs/belgian-small-business-prospects.md)
bevat concrete website-/procesobservaties, een beperkte pilot per bedrijf,
prijs-/tijdhypotheses en tegenargumenten. Deze dossiers zijn in de lokale CRM
opgenomen; er zijn geen berichten verstuurd of commerciële contactrechten verleend.

Codex development uses a project-local [RTK workflow](docs/rtk.md) for compact
terminal output. Run `node scripts/install-rtk.mjs` once on a new macOS checkout;
the binary and history stay under ignored `.local/`. No application dependency,
global Codex hook or OpenRouter change is involved.

## Production Engine and secure local database

The first production workflow creates a real, dependency-free four-page website from a synthetic brief, using approved AI tool calls, restricted filesystem writes, OS-isolated builds/tests, local Git checkpoints, private previews and exact-artifact owner approval. It is a **structured website compiler**, not an arbitrary autonomous coding agent. [Setup, security and boundaries](docs/production-engine.md) · [Experiment results](docs/production-validation.md).

On the existing macOS workstation, the application now uses a separate **TLS + SCRAM-authenticated MongoDB** on port 27018 with a single-database application role. The 21 acquisition leads were migrated. The previous MongoDB instance contains unrelated data and was not modified; its old copy remains unauthenticated. [Database operations](docs/secure-database.md).

```sh
npm run db:setup-secure
# After reading docs/production-engine.md and explicitly enabling its local flags:
npm run dev
# In another terminal, with the local API and approved model running:
npm run production:experiment
npm run production:experiment -- --revision
```

Open [Production](http://localhost:5173/#production). No outreach, public deployment or commercial service launch is authorized by a successful experiment.

## Customer acquisition milestone

The acquisition page discovers real published service requests through the official TED API and stores source evidence, qualification, contact rights, opt-outs, version-bound draft reviews, communication history and actual finances. It works without live AI. [Setup and boundaries](docs/customer-acquisition.md) · [10 real Belgian dossiers and three source-analysis samples](docs/customer-acquisition-validation.md). These are evidence-screened requests, not ten sales-qualified customers; no outreach or revenue is claimed.

For the isolated persistent preview, with local MongoDB running:

```sh
npm run build
PORT=3002 npm start
# Uses the authenticated database configuration in .env; stop the dev API first.
```

Open [Customer Acquisition](http://127.0.0.1:3002/#acquisition). `npm run acquisition:validate` verifies this running local API and writes its private report under ignored `.local/`. Do not run two snapshot writers against the same database. No API keys, paid models or email connector are required for this workflow.

Private business infrastructure for the owner: an AI company operating system intended to research opportunities, acquire suitable customers, deliver paid work and manage revenue, costs and maintenance. The internal platform/dashboard is not a SaaS product offered to customers. Vue 3/Vite + Express + optional MongoDB remain the foundation; surveys are one small independent experiment.

**Current status:** working local portfolio, manually recorded real EUR cash/time/evidence, deterministic business review and a bounded productfeed CSV audit. The original survey dashboard remains a clearly labeled mock demo. No real revenue or customers are seeded. A backend OpenRouter gateway and an internal needs-to-pilot draft workflow are now available, with mock/free-only defaults, bounded requests, usage records and owner review. No paid AI, automatic prospect contact, live customer monitoring or external spending is enabled.

Repository: [zurnai-aura/M-automation](https://github.com/zurnai-aura/M-automation).

## Business direction

The [business strategy](docs/bedrijfsstrategie.md) defines the full commercial lifecycle, modular agent roles, four autonomy levels and the shortest validation path to a first paying customer. These are target capabilities, not implemented autonomous customer acquisition or delivery. The owner retains control over binding contracts, sensitive customer communication, expenses and final delivery. Validate workflows before adding complex multi-agent infrastructure.

- [Research and ranking of 15 concrete income models](docs/marktonderzoek.md), with primary sources, contrary evidence and explicit assumptions.
- [Private company-operations roadmap and financial milestones](docs/roadmap.md): €10 received revenue, then €100/500/1,000/5,000+ monthly net profit as ambitions.
- [Architecture and seven responsibilities](docs/architecture.md), including exact implemented limits.
- [Codebase audit and reuse decisions](docs/codebase-audit.md).

Current top hypotheses: a paid productfeed repair/audit pilot, a niche tender qualification briefing, and API-contract monitoring for integration agencies. None is validated by our own sales yet. The survey [pilot plan](docs/inkomstenstrategie.md) is scoped to surveys and does not block the wider project.

## Quick start

Requirements: Node.js **22.12+** (Node 24 LTS recommended), npm 10+, Git. MongoDB is optional.

```sh
npm install
cp .env.example .env
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). The backend runs at [http://127.0.0.1:3001/api/health](http://127.0.0.1:3001/api/health). The Vite proxy forwards `/api` requests; no browser-side secrets are needed. Start commands from the repository root. Stop both servers with Ctrl+C.

**Default storage is in memory: all portfolio and demo changes disappear on backend restart. Use MongoDB plus exports before relying on real records.** Refreshing the browser preserves changes. All seven mock adapters start enabled, eight opportunities are available, and 30 days of sample history are provided. Repeated scans deliberately return the same fixture IDs to demonstrate duplicate detection.

### AI setup

Put your OpenRouter key only in the ignored root `.env`, on `OPENROUTER_API_KEY=`. Never overwrite an existing populated `.env` with the example. Restart the backend after changes. See [AI setup, actual verification and privacy limits](docs/ai-setup.md).

Open **AI-beheer** to inspect gateway status, model pricing/capabilities, per-role assignments, usage, tightened limits, emergency stop and pending internal reviews. Default `AI_MODE=mock` consumes no inference. Live generation requires MongoDB and an explicitly free, capable model. Paid mode is blocked. A real free synthetic test succeeded at $0 with a one-test owner-approved privacy exception; ordinary app requests retain strict no-collection/ZDR and may have no eligible free endpoint. That exception does not authorize customer data or repeated tests.

Only Sales currently implements an internal pilot draft. The other roles are assignment/configuration foundations. Approval reviews that exact internal draft; it sends no message, signs no contract, incurs no approved expense and delivers nothing to a customer.

### Try the portfolio

The default page is **Inkomstenportfolio**. It starts with zero real income, four proposed experiments and zero approved local budgets. It contains no customer claims or fictional real-world activity.

1. Load a synthetic CSV in the feed-audit panel, confirm local processing permission and run the bounded audit. Inspect row-level repair guidance and export the JSON report. This demonstrates execution, not customer value or income.
2. Record an actual evidence signal and active time against one experiment. Signals never increase revenue.
3. Set a local policy with a reason; this never authorizes or makes an external payment. Pause/stop blocks that experiment's module. Recorded overspend also blocks future runs without hiding historical costs.
4. For genuine records, use MongoDB. Enter received money/expenses/refunds with a unique reference, source reference and status. Pending is excluded. No points or demo completions enter these totals. Do not enter fictional payments as real revenue.
5. Export the portfolio as a local backup. API routes also support pending confirmation, exact correction reversals and adding independent experiments; the initial UI does not yet expose every correction/history workflow.

Financial figures are operating cash contribution before personal taxes and own labour, excluding VAT, based on user records. Full reconciled net-profit accounting and bank verification are not implemented. Own-time planning value is a separate adjustable assumption (€15/hour initially).

### Try the survey demo

1. Review earnings, pending payments, available surveys, platform counts and estimated hourly earnings on Overview.
2. Filter Opportunities by platform, duration, search or hourly target. Open a row to see its details.
3. Use **Record demo completion** to add a pending payment to local bookkeeping. This does not submit a survey.
4. Open Survey history and use **Mark paid** to move a sample payment from pending to received exactly once.
5. Pause an individual mock adapter on Platforms. A paused adapter is skipped on future scans; existing opportunities remain until expiry.
6. Toggle discovery, ranking or in-app notifications on Automations. Run a mock scan and inspect the activity log.
7. Adjust the minimum hourly target in Settings. Green rate badges identify qualifying opportunities.

All mock fixtures are already present initially, so a normal scan reports zero new opportunities. Notifications are generated only for newly discovered IDs, not repeated scans. There are no system, email or push notifications yet.

## Commands

| Command              | Purpose                                                                      |
| -------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`        | Run Vue and the API with automatic reload                                    |
| `npm test`           | Run Node's domain and HTTP integration tests                                 |
| `npm run build`      | Create the optimized frontend in `apps/web/dist`                             |
| `npm run test:mongo` | Optional real MongoDB persistence test; requires a running instance          |
| `npm run ai:verify`  | Explicit one-request synthetic live test; separate MongoDB database required |
| `npm run check`      | Run tests and the frontend build                                             |
| `npm start`          | Run Express and serve the previously built frontend on port 3001             |

For a single-server local build:

```sh
npm run build
npm start
```

Then open [http://127.0.0.1:3001](http://127.0.0.1:3001). This is a local personal application, not an authenticated public deployment. The API intentionally rejects non-loopback hosts and cross-site changes. Do not expose it through a public tunnel or reverse proxy before adding authentication and deployment hardening.

### Optional MongoDB persistence

Start your own local MongoDB instance, then set the following in the root `.env`:

```dotenv
STORAGE=mongodb
MONGODB_URI=mongodb://127.0.0.1:27017/income_automation_hub
```

Restart the backend. On first launch, sample survey data and an empty real portfolio are used; after the first successful mutation, workspace changes persist across restarts. Existing snapshots gain the separate portfolio without changing survey records. Connection failures stop startup rather than silently switching storage.

The MVP stores the workspace as one atomic `WorkspaceSnapshot` document. This keeps completions and payments consistent on a standalone MongoDB instance without requiring a replica set. Initial normalized Mongoose models are included for `Opportunity`, `Payment`, `Platform`, `Activity`, `Settings` and `ApiUsage`; migration to their own collections is a roadmap item. Their declared indexes do **not** apply to snapshot arrays. Duplicate and payment invariants currently run in the serialized, single-process application store. This design is for one local user and one API process; it is not suitable for multiple workers. Activity history is capped at 200 events; survey/payment retention and snapshot-size limits must be implemented before long-running live use.

### Optional scheduled mock scans

```dotenv
ENABLE_SCHEDULER=true
SCAN_INTERVAL_MINUTES=15
```

Restart the server. Scans begin after the first interval, run only in the API process, respect the discovery switch and enabled adapters, and cannot overlap. Limits: 60 mock scans per rolling hour and 180 local API requests per minute. Jobs are not durable and missed intervals are not replayed.

### Configuration and secrets

See [`.env.example`](.env.example). `DATA_MODE=mock` is the only supported survey-connector mode. It does not populate the separate real portfolio ledger. Keep `.env`, credentials and notification links out of Git. `.env.example` contains placeholders only. Never put API keys in `VITE_*` variables, because Vite exposes those to the browser. `OPENAI_API_KEY` remains an unused legacy placeholder. OpenRouter uses server-only `OPENROUTER_API_KEY`; its actual USD usage is kept separately from the legacy survey counters and EUR cash ledger. No AI credential enters frontend state.

If you change `PORT`, also update the proxy target in `apps/web/vite.config.js`. `WEB_ORIGIN` controls the permitted local dev origin (both localhost and 127.0.0.1 aliases are accepted). Production-build requests to the configured API port are accepted as well.

## Structure

```text
apps/
  web/
    src/
      App.vue                 Dashboard navigation and workflows
      components/             Chart, opportunity table, icons, platform marks
      api.js                  Same-origin API client
      style.css               Responsive dashboard styles
  api/
    src/
      adapters/               Legacy survey contract/catalog/mock adapters
      modules/                Independent local module registry and feed-audit
      ai/                     Provider adapters, model policy, bounded drafts and usage
      portfolio/              Generic experiments, financial math and business rules
      automation/             Shared local runner plus survey discovery/scheduler
      config/                 Validated server environment
      data/                   Fictional fixtures
      db/                     Serialized memory / MongoDB snapshot store
      middleware/             Central errors and request IDs
      models/                 Initial Mongoose schemas and indexes
      routes/                 Validated API operations
      services/               Rates, ranking and earnings calculations
    test/                     Domain and HTTP integration tests
scripts/                      Dependency-free development runner
docs/                         Architecture, API, research and roadmap
.github/workflows/            CI checks
```

## Platform integrations and boundaries

The MVP uses one reusable mock implementation registered for Prolific, AttaPoll, Toluna, YouGov, MOBROG, Ipsos iSay and LifePoints. Platform-specific live adapters are deliberately absent. The initial official-source investigation is in [platform research](docs/platform-research.md), with checked links and uncertainties for each platform.

A public business/research API is not evidence of participant access. An emailed invitation is not permission to scrape survey pages or generate responses. A later email connector will need the user's consent, least-privilege mailbox access, regional terms review, sender validation and redaction of invitation tokens. All responses remain under the user's control on the original platform.

## Development and GitHub

Use conventional commits, for example `feat: add permitted email invitation adapter`, `fix: exclude expired opportunities`, or `docs: update platform permissions research`. Commit the lockfile. New modules should depend on the adapter contract and shared engine, not platform-specific dashboard logic.

The configured remote should be:

```sh
git remote -v
# origin https://github.com/zurnai-aura/M-automation.git
```

For a private repository, authenticate Git on your machine with an account that has access. Once authentication works and the remote branch has been inspected, publish the local initial commit:

```sh
git ls-remote origin
git push -u origin main
```

Do not force-push over existing remote work. If GitHub returns `Repository not found`, verify both the URL and the signed-in account's access. No access tokens should appear in the remote URL.

## Further documentation

- [Architecture and extension contract](docs/architecture.md)
- [API reference](docs/api.md)
- [Official platform research](docs/platform-research.md)
- [Incremental development roadmap](docs/roadmap.md)
- [Critical income validation plan (Dutch)](docs/inkomstenstrategie.md)

## Verification

The foundation is checked with the Node domain/HTTP suite, a production frontend build, browser workflows (scan, completion, payment receipt, settings, filters and mobile navigation), and an isolated local MongoDB persistence test. Run the MongoDB check separately against a running instance:

```sh
MONGODB_TEST_URI=mongodb://127.0.0.1:27017 npm run test:mongo
```

This test creates and removes its own uniquely named disposable database. It verifies persistence after reconnecting and rollback of rejected mutations. It does not modify the database named in `MONGODB_URI`.

## Verification limits

The baseline checks cover rate calculations, configuration boundaries, sample totals, idempotent bookkeeping, duplication, toggles, adapter failure isolation, overlapping scans, blocked live adapters and API validation. The optional MongoDB test requires a running instance and is separate from the default CI checks. There is no live survey-platform or mailbox integration. AI tests use simulated providers plus an explicitly authorized free synthetic verification; see the AI setup record for its privacy exception and limits. No open-source license is selected for this private project yet.
