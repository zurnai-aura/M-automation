# Synthetic website comparison

Run from the root with Node 24, the local API running, a local OpenRouter key and the project Chromium installation. Only run when the owner has explicitly requested this external benchmark.

- Local generation uses `node scripts/benchmark-free-design.mjs Kader Tijm Spaak`.
- The strict manual experiment uses `node --env-file-if-exists=.env scripts/benchmark-router-design.mjs --run`.
- Only with explicit permission for synthetic data sharing, use `node --env-file-if-exists=.env scripts/benchmark-router-design.mjs --synthetic-only nvidia/nemotron-3-ultra-550b-a55b:free`. This permits provider retention and training for these three fixtures. It requests up to 16,384 tokens per file, capped by the model. The switch is per invocation. It does not change the app policy, the default CLI path or account settings.
- Use the printed numeric run ID with `node scripts/check-router-design.mjs RUN_ID` to build complete source pairs and inspect them in Chromium. A nonzero exit indicates missing or failing cases. Screenshots and checks stay under `.local/router-design/RUN_ID/<name>/qa/`.

The manual CLI uses the OpenRouter adapter directly, independently of scheduled agents and their Ollama-only policy. It checks the local emergency stop before each attempt. It never accepts customer briefs or arbitrary prompts. The second request includes the model's HTML with host controls. Images remain local. The strict CLI pins the free GLM endpoint, checks catalog and ZDR membership, denies data collection, disables fallback and caps prices at zero. Both modes verify free catalog prices, prohibit fallback and send a zero-price cap. Requests and token usage are recorded separately in metrics.jsonl, outside the agent ledger. Allow up to six requests per invocation. On HTTP 429 the script skips the blocked case and waits 30 seconds before the next case. Do not restart repeatedly on rate limits.

The two paths share copy, art direction, host controls, image files, source validation, build and browser checks. Local results may include visual review and automatic repairs. The strict path requests low reasoning effort. The synthetic sharing path uses model defaults. Compare final site usability separately from first-pass reliability. Count a missing file as a delivery failure and leave its design quality unscored. Review hierarchy, typography, spacing, fidelity to each brief, mobile navigation and contact flow by eye. The form only validates locally.

## First live comparison

The free ZDR catalog yielded one suitable general-purpose text generator, GLM-5.3 via Decart. One default request for Kader used all 4,096 completion tokens for reasoning with zero reported cost and no source. Disabling reasoning returned HTTP 400. The final low-effort run returned HTTP 429 on each of Kader, Tijm and Spaak. No cloud design could be scored. The account still showed 49 free requests remaining.

Rebuilding the three existing local source pairs passed browser QA. At 1280 and 390 CSS pixels all three fit horizontally. Tijm had the strongest palette but missed the right-hand arch. Kader lacked the asymmetric grid and needed space between the CTA and image. Spaak missed the yellow poster direction and the single orange ring resembled a loading indicator. None was approved for customer delivery.


## Offline comparison

Use `node scripts/check-router-design.mjs RUN_ID --repair` to apply the existing deterministic layout corrections once and repeat QA. Source files remain unchanged. The corrected build is in dist, with the original QA in first-pass when a correction was attempted. Regenerating without --repair rebuilds the original design.

Run `node scripts/compare-router-design.mjs RUN_ID OTHER_RUN_ID` and open `.local/router-design/comparison.html`. Use the checkbox to switch viewport, click a screenshot for full height or open the built site. Incomplete cases display no preview. For a local baseline, create a separate 13-digit run directory, write run.json with an id label and copy only the verified synthetic src/index.html and src/style.css into each matching case folder. Run the same local build and QA. This comparison utility reads files offline and has no access to the generation request path.

## Synthetic sharing trial

The local comparator was the previously corrected Qwen3 4B output. Nemotron 3 Ultra generated all three source pairs in 67.5 seconds of summed API time. Kader required a font size correction for its form across four viewports. Tijm and Spaak passed immediately. The strongest improvement was Spaak's high-contrast poster and numbered services. Its ornate heading felt out of place for a repair shop. Tijm's desktop photo remained left of the title with a large blank area, and the mobile photo came before the heading. The local Tijm had a clearer mobile hierarchy. No design is approved for customer delivery.

Gemma 4 31B returned HTTP 429 on all three briefs. Flint v1.1 timed out on the first HTML request and Nemotron 3.5 Lightning timed out on the first stylesheet. Both runs stopped at that point. Liquid LFM-3 1.7B spent its 8,192 output tokens entirely on reasoning for Kader and Tijm and returned HTTP 429 on Spaak. These are availability and completion observations from one trial, not design scores. All reported charges were zero. Timed-out requests provided no usage receipt.

Nemotron 3.5 Super VL returned invalid CSS for Kader. Tijm passed after automatic corrections and followed the arched photo direction more closely, with excessive desktop spacing between heading and CTA. Spaak failed the contact visibility check at 1440px. Across these six cloud models, Ultra alone produced three passing builds after correction. The offline gallery included the three local baselines and all five renderable cloud results, including the failed Spaak for review.
