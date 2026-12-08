# Architecture

The repository is an npm-workspace monorepo. Vue renders the single-user workspace and calls Express through a same-origin `/api` proxy. Express owns configuration, validation, the automation engine and the state store. No credentials enter frontend state.

## Flow

```text
Vue dashboard → Express routes → serialized state store → memory or MongoDB snapshot
                        ↓
                automation engine → adapter registry → mock metadata
                        ↓
              deduplication / activity log / optional in-app notification
```

## Adapter contract

`PlatformAdapter` defines a discovery-only boundary. `discover()` is asynchronous and returns normalized metadata: a platform-scoped stable external ID, globally unique internal ID, title, integer reward cents, currency, positive duration minutes, source, status, timestamps and a platform URL. It has no answer-generation or submission method. All registered adapters currently have `mode: mock`. The engine rejects any other mode before discovery is called.

`MockPlatformAdapter` reuses one implementation with platform-specific fixtures; the seven catalog entries contain branding, the candidate integration route and official research sources. Add future approved adapter implementations in `adapters/`, then register them explicitly. Do not enable live mode by merely changing an environment variable or platform setting.

## Money and ranking

Amounts are integer cents. This demo accepts EUR only, with fictional cash equivalents even for platforms that use points in reality. `rewardCents × 60 / durationMinutes` gives the estimated hourly rate, rounded to cents. Invalid rates are unknown and sort last. The overall available-survey estimate uses total reward divided by total duration, not a mean of hourly rates. Ranking is optional; duplicate detection is always an invariant. Expected disqualification, tax, availability and platform payout thresholds are not modeled.

Received earnings sum paid payments; pending earnings sum pending payments. Marking a survey complete atomically records one pending payment. Repeated completions or payment receipts return 409 and do not change totals. The chart groups received payments by local calendar day. Existing discovered opportunities remain visible when an adapter is paused; expiry controls availability separately.

## Persistence and consistency

The memory store is the default and is reset on API restart. MongoDB optionally persists an atomic workspace snapshot. Each mutation copies the previous state, executes inside one promise queue, persists successfully, then publishes the new in-memory state. A failed operation does not commit its copy. This prevents lost updates and completion/payment splits in one process. It is not a distributed lock.

The initial normalized Mongoose models declare validation and intended unique indexes for opportunities and payments. They are initial migration targets, not the snapshot storage format. Before multi-user/live use, migrate to normalized collections, introduce owner scoping and use transactional updates on a replica set. Migrate existing snapshots explicitly instead of automatically discarding user data.

## Scheduling, failures and limits

The opt-in process-local scheduler runs at a configurable interval. The engine prevents overlap and limits mock scans to 60 per rolling hour. Disabled discovery skips execution; disabled platforms are not queried. Adapter failures become activity entries while the next adapter continues. In-app notifications are activity entries emitted only for new opportunities. Logs retain 200 events. Jobs have no durable queue, replay, distributed lock or retry backoff yet.

The API uses a local process-wide 180-request/minute limit, loopback host validation, same-origin write checks, JSON-only mutation bodies, bounded body size and explicit accepted fields. Errors have a stable JSON shape and a generated request ID. Internal errors return a generic message, and server logs omit raw request bodies and credentials. This is a local unauthenticated application; these controls do not replace authentication for deployment.

## AI and future income modules

No OpenAI dependency or request exists in this phase. `ApiUsage` provides the initial accounting shape; current call and cost counters are zero, not a working paid-provider meter. A future module must reserve/check budget before each call, apply timeouts and provider limits, record actual token use and pricing, and avoid sending personal survey answers or mailbox content by default.

Add other legitimate income modules behind a separate adapter/normalization layer and the shared engine. Keep module eligibility, permissions and user actions explicit. Extend the shared opportunity type and UI only when a new source needs them; do not couple the engine to survey-specific navigation.
