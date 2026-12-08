# Income Automation Hub

A modular personal dashboard for finding and managing legitimate online income opportunities. The first milestone focuses on paid surveys, with **Vue 3 + Vite**, **Node.js + Express**, and initial **Mongoose models** for MongoDB.

**Status: working local MVP, mock data only.** No platform accounts are connected. No surveys are answered or submitted. No OpenAI calls are made. Displayed earnings, rewards and EUR conversions are fictional examples, not promised income.

Repository: [zurnai-aura/M-automation](https://github.com/zurnai-aura/M-automation).

## Revenue objective

The goal is verified income, not larger demo totals. The [critical income validation plan](docs/inkomstenstrategie.md) defines a bounded practical pilot, full time/cost measurement and explicit continue/stop criteria. This app has not demonstrated real earnings yet. The next product milestone is manual real-attempt/payment tracking, separated from mock data, followed by a verified cashout. Further integrations and AI depend on measured economic value.

## Quick start

Requirements: Node.js **22.12+** (Node 24 LTS recommended), npm 10+, Git. MongoDB is optional.

```sh
npm install
cp .env.example .env
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). The backend runs at [http://127.0.0.1:3001/api/health](http://127.0.0.1:3001/api/health). The Vite proxy forwards `/api` requests; no browser-side secrets are needed. Start commands from the repository root. Stop both servers with Ctrl+C.

Default storage is in memory. Refreshing the browser preserves changes; restarting the backend resets the demo. All seven mock adapters start enabled, eight opportunities are available, and 30 days of sample history are provided. Repeated scans deliberately return the same fixture IDs to demonstrate duplicate detection.

### Try the MVP

1. Review earnings, pending payments, available surveys, platform counts and estimated hourly earnings on Overview.
2. Filter Opportunities by platform, duration, search or hourly target. Open a row to see its details.
3. Use **Record demo completion** to add a pending payment to local bookkeeping. This does not submit a survey.
4. Open Survey history and use **Mark paid** to move a sample payment from pending to received exactly once.
5. Pause an individual mock adapter on Platforms. A paused adapter is skipped on future scans; existing opportunities remain until expiry.
6. Toggle discovery, ranking or in-app notifications on Automations. Run a mock scan and inspect the activity log.
7. Adjust the minimum hourly target in Settings. Green rate badges identify qualifying opportunities.

All mock fixtures are already present initially, so a normal scan reports zero new opportunities. Notifications are generated only for newly discovered IDs, not repeated scans. There are no system, email or push notifications yet.

## Commands

| Command              | Purpose                                                             |
| -------------------- | ------------------------------------------------------------------- |
| `npm run dev`        | Run Vue and the API with automatic reload                           |
| `npm test`           | Run Node's domain and HTTP integration tests                        |
| `npm run build`      | Create the optimized frontend in `apps/web/dist`                    |
| `npm run test:mongo` | Optional real MongoDB persistence test; requires a running instance |
| `npm run check`      | Run tests and the frontend build                                    |
| `npm start`          | Run Express and serve the previously built frontend on port 3001    |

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

Restart the backend. On first launch, the same demo data is used; after the first successful mutation, workspace changes persist across restarts. Connection failures stop startup rather than silently switching storage.

The MVP stores the workspace as one atomic `WorkspaceSnapshot` document. This keeps completions and payments consistent on a standalone MongoDB instance without requiring a replica set. Initial normalized Mongoose models are included for `Opportunity`, `Payment`, `Platform`, `Activity`, `Settings` and `ApiUsage`; migration to their own collections is a roadmap item. Their declared indexes do **not** apply to snapshot arrays. Duplicate and payment invariants currently run in the serialized, single-process application store. This design is for one local user and one API process; it is not suitable for multiple workers. Activity history is capped at 200 events; survey/payment retention and snapshot-size limits must be implemented before long-running live use.

### Optional scheduled mock scans

```dotenv
ENABLE_SCHEDULER=true
SCAN_INTERVAL_MINUTES=15
```

Restart the server. Scans begin after the first interval, run only in the API process, respect the discovery switch and enabled adapters, and cannot overlap. Limits: 60 mock scans per rolling hour and 180 local API requests per minute. Jobs are not durable and missed intervals are not replayed.

### Configuration and secrets

See [`.env.example`](.env.example). `DATA_MODE=mock` is the only supported mode. Keep `.env`, credentials and notification links out of Git. `.env.example` contains placeholders only. Never put API keys in `VITE_*` variables, because Vite exposes those to the browser. `OPENAI_API_KEY` is a reserved server-only placeholder and is unused in this milestone. AI usage and cost counters remain zero until an explicit, budget-limited integration is built.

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
      adapters/               Platform contract, research catalog, mock adapters
      automation/             Discovery engine, duplicate detection, scheduler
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

The foundation has been checked with the Node domain/HTTP suite, a production frontend build, browser workflows (scan, completion, payment receipt, settings, filters and mobile navigation), and an isolated local MongoDB persistence test. Run the MongoDB check separately against a running instance:

```sh
MONGODB_TEST_URI=mongodb://127.0.0.1:27017 npm run test:mongo
```

This test creates and removes its own uniquely named disposable database. It verifies persistence after reconnecting and rollback of rejected mutations. It does not modify the database named in `MONGODB_URI`.

## Verification limits

The baseline checks cover rate calculations, configuration boundaries, sample totals, idempotent bookkeeping, duplication, toggles, adapter failure isolation, overlapping scans, blocked live adapters and API validation. The optional MongoDB test requires a running instance and is separate from the default CI checks. There is no live platform, mailbox or OpenAI integration test because none of those integrations is implemented. No open-source license is selected for this private project yet.
