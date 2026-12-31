# Synthetic website comparison

Run from the root with Node 24, the local API running, a local OpenRouter key and the project Chromium installation. Only run when the owner has explicitly requested this external benchmark.

- Local generation uses `node scripts/benchmark-free-design.mjs Kader Tijm Spaak`.
- The manual experiment uses `node --env-file-if-exists=.env scripts/benchmark-router-design.mjs --run`.
- Use the printed numeric run ID with `node scripts/check-router-design.mjs RUN_ID` to build complete source pairs and inspect them in Chromium. A nonzero exit indicates missing or failing cases. Screenshots and checks stay under `.local/router-design/RUN_ID/<name>/qa/`.

The manual CLI uses the OpenRouter adapter directly, independently of scheduled agents and their Ollama-only policy. It checks the local emergency stop before each attempt. It never accepts customer briefs or arbitrary prompts. The second request includes the model's HTML with host controls. Images remain local. The CLI pins the free GLM endpoint, checks catalog and ZDR membership, denies data collection, disables fallback and caps prices at zero. Requests and token usage are recorded separately in metrics.jsonl, outside the agent ledger. Allow up to six requests per invocation. On HTTP 429 the script skips the blocked case and waits 30 seconds before the next case. Do not restart repeatedly on rate limits.

The two paths share copy, art direction, host controls, image files, source validation, build and browser checks. Local results may include visual review and automatic repairs. The manual path measures first-pass generation with low reasoning effort. Compare final site usability separately from first-pass reliability. Count a missing file as a delivery failure and leave its design quality unscored. Review hierarchy, typography, spacing, fidelity to each brief, mobile navigation and contact flow by eye. The form only validates locally.

## First live comparison

The free ZDR catalog yielded one suitable general-purpose text generator, GLM-5.3 via Decart. One default request for Kader used all 4,096 completion tokens for reasoning with zero reported cost and no source. Disabling reasoning returned HTTP 400. The final low-effort run returned HTTP 429 on each of Kader, Tijm and Spaak. No cloud design could be scored. The account still showed 49 free requests remaining.

Rebuilding the three existing local source pairs passed browser QA. At 1280 and 390 CSS pixels all three fit horizontally. Tijm had the strongest palette but missed the right-hand arch. Kader lacked the asymmetric grid and needed space between the CTA and image. Spaak missed the yellow poster direction and the single orange ring resembled a loading indicator. None was approved for customer delivery.
