# Incremental roadmap

## Milestone 1 — Local foundation (implemented)

- Vue 3/Vite dashboard with overview, opportunities, history, platform management, automations and settings.
- Express API, reusable mock adapters and discovery engine.
- Ranking, duplicate detection, manual completion/payment bookkeeping and recent activity.
- Independent module/platform toggles and opt-in scheduled mock scans.
- Memory storage, optional atomic MongoDB snapshot persistence and initial normalized database models.
- Official-source integration feasibility notes, test suite and CI workflow.

A local isolated MongoDB test verifies reconnection persistence and rejected-mutation rollback. Link and push to the private GitHub remote once authenticated access is available.

## Milestone 2 — Reliable personal records

- Extend MongoDB integration coverage to interrupted writes, snapshot migration and database availability failures.
- Move snapshots into owner-scoped normalized collections; enforce indexes and atomic accounting transitions.
- Add explicit manual entry/import of real survey metadata and native rewards, keeping it separate from fixtures.
- Track native currency/points and optional explicit conversion rates; never silently treat points as EUR.
- Add corrections, payment reconciliation, export/deletion and retention controls.
- Define authentication and backup requirements before any remote hosting.

Acceptance: a real manually entered opportunity and payment survive restarts, duplicates cannot double-count, and demo records cannot enter real totals.

## Milestone 3 — First permitted discovery integration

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
