# Incremental roadmap

## Revenue validation takes priority

The next objective is a verified real payment with complete active-time and cost records, not more demo features. Follow the [critical income validation plan](inkomstenstrategie.md): a bounded 14-day pilot, one accessible platform first, separate demo/real data, and explicit continue/stop criteria. The initial proposed €8/hour operating-return threshold is a decision assumption before personal taxes, not an earnings forecast. No paid AI or new hosting spend is needed for the pilot.

A live integration is justified only after both permission and economic value are established. Study rates alone exclude search/screenout/admin time and do not establish available work volume. Later milestones below are conditional on evidence; they are not a commitment to implement all seven platforms.

## Milestone 1 — Local foundation (implemented)

- Vue 3/Vite dashboard with overview, opportunities, history, platform management, automations and settings.
- Express API, reusable mock adapters and discovery engine.
- Ranking, duplicate detection, manual completion/payment bookkeeping and recent activity.
- Independent module/platform toggles and opt-in scheduled mock scans.
- Memory storage, optional atomic MongoDB snapshot persistence and initial normalized database models.
- Official-source integration feasibility notes, test suite and CI workflow.

A local isolated MongoDB test verifies reconnection persistence and rejected-mutation rollback. Link and push to the private GitHub remote once authenticated access is available.

## Milestone 2 — Real records and first verified payment

- Extend MongoDB integration coverage to interrupted writes, snapshot migration and database availability failures.
- Move snapshots into owner-scoped normalized collections; enforce indexes and atomic accounting transitions.
- Prioritize manual entry of real attempts, actual time, search/screenout/admin time and native rewards in an empty real workspace, kept separate from fixtures.
- Separate pending, approved, rejected and paid rewards; reconcile grouped cashouts without counting reward and cashout twice. Track fees and distinguish cash from points/gift cards.
- Execute the bounded pilot before extending discovery or adding paid services.
- Track native currency/points and optional explicit conversion rates; never silently treat points as EUR.
- Add corrections, payment reconciliation, export/deletion and retention controls.
- Define authentication and backup requirements before any remote hosting.

Acceptance: real attempt/payment records survive restarts; duplicates and grouped payouts cannot double-count; demo records cannot enter real totals; an actual cashout is reconciled to its attempts and all active time. Report realized operating cash return before personal taxes, sample size, available work and uncertainty before deciding whether to continue.

## Milestone 3 — First permitted discovery integration

- First pass the pilot's economic decision gate; otherwise pause integration work.
- Recheck actual regional terms and written entitlements for one platform.
- Prototype with consented, redacted email fixtures before mailbox access.
- Choose the smallest mailbox scope, sender allowlist and validated link domains; store no raw emails by default.
- Parse reward and duration conservatively, preserve unknowns, deduplicate invitations and handle expiry.
- Add backoff, per-source limits, cursor/checkpoint state and revoke/disconnect controls.

Acceptance: authorized invitation metadata reaches the dashboard with a source and timestamp; no platform survey is answered, submitted or scraped.

## Milestone 4 — Useful notifications and operations

- Add an optional notification delivery channel, quiet hours, minimum-rate alerts and duplicate suppression.
- Introduce persistent jobs only when uptime/retry requirements justify them.
- Add failure recovery, structured redacted logs and integration health indicators.
- Verify cost/hosting choices against free-tier limits before deployment.

Acceptance: one qualifying new opportunity creates one notification, failures recover safely, and limits remain enforced across restarts.

## Milestone 5 — Optional budget-limited AI

- Use deterministic parsing/ranking first; add AI only for a demonstrated metadata extraction need.
- Reserve a small explicit budget before calls, enforce request/token limits, and record actual usage and pricing.
- Keep the feature off by default, redact personal data and allow independent disabling.
- Never generate personal survey answers or automate prohibited submissions.

Acceptance: calls stop at the configured budget; usage/cost reconcile with provider data; the dashboard works with AI disabled.

## Milestone 6 — Additional legitimate income modules

- Evaluate each source's official integration and participation rules independently.
- Reuse adapter, scheduling, normalization, accounting and activity interfaces.
- Add one module at a time with fixtures, permission notes and acceptance tests.
