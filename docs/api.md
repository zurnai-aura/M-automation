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
