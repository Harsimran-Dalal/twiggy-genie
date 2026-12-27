# Twiggy Genie

**Conversational food ordering for India AI Open Round 2.** Search the organizer’s catalogue by dish, budget, diet, allergens and delivery time. Review a cart with Genie in the browser or use the same commerce tools from an MCP-compatible assistant. Checkout and delivery are simulated.

[Open the live app](https://twiggy-genie-alpha-one.vercel.app/) | [Connect an MCP client](MCP.md) | [Architecture](ARCHITECTURE.md) | [Evaluation evidence](EVAL_REPORT.md)

![Twiggy Genie desktop landing page with the mascot and food discovery links](docs/screenshots/landing-desktop.jpg)

## Try it

1. [Create a simulator account](https://twiggy-genie-alpha-one.vercel.app/signup), select Bengaluru and enter a simulator delivery address.
2. Open Genie and ask **"Find something spicy under ₹300, vegetarian, no peanuts, and delivered within 30 minutes."**
3. Open a recommendation or add it to the cart. Select checkout to review the price, restrictions and ETA before approving the simulated order. Orders above ₹2,000 require a second approval.

| Capability | What the release supports |
| --- | --- |
| Storefront | Browse restaurants and menus, edit quantities, review orders, track progress, and edit profile, diet and allergens. |
| Genie | Streaming responses and actual MCP tool activity, exact-dish cards, Hinglish and browser-dependent voice input, delivered-order preferences and Kolkata meal-time suggestions. |
| Shared commerce | Integer-paise totals, owner-scoped orders and deterministic diet, allergen, availability and budget checks. |
| Simulator | Persistent tracking from placement to delivery, with cancellation during the permitted early stages. |

<details>
<summary>See the mobile storefront</summary>

<img src="docs/screenshots/landing-mobile.jpg" alt="Twiggy Genie production landing page at a mobile viewport" width="320">

</details>

<details>
<summary>Explore the discovery and Genie screens</summary>

![Restaurant discovery filtered to Dosa results](docs/screenshots/discovery-desktop.jpg)

![Signed-in Genie conversation and recommendation cards](docs/screenshots/genie-desktop.jpg)

The landing screenshots show production. The signed-in views use the same release build with a disposable database and the organizer catalogue.

</details>

## Connect an MCP client

Use Streamable HTTP at `https://twiggy-genie-alpha-one.vercel.app/mcp`. The evaluation endpoint is public and creates a fresh isolated profile. Add the returned token to the client’s `Authorization: Bearer <token>` header.

```powershell
$body = @{ diet = 'veg'; allergens = @('peanut'); city = 'Bengaluru'; budget = 500 } | ConvertTo-Json -Compress
$env:TWIGGY_MCP_TOKEN = (Invoke-RestMethod -Method Post -Uri 'https://twiggy-genie-alpha-one.vercel.app/api/eval/token' -ContentType 'application/json' -Body $body).token
```

Start with `search_restaurants` or `get_menu`. Use `view_cart` and `preview_order` before an approved `place_order`. The client controls how it gets human approval. [All eight tools, Inspector and CLI setup](MCP.md)

## Run locally

Use Node 24, npm 11 or later, and PostgreSQL. Copy `.env.example` to `.env.local` on a fresh clone, then configure a development database and a session secret. Add a server-side Gemini key from a confirmed free-tier project for model-backed chat. OpenRouter’s free router is an optional fallback. See [database setup](DATABASE.md) and [authentication](AUTHENTICATION.md).

The organizer data is distributed separately. Download the original archive, check its SHA-256, and extract it into `data/twiggy_genie_v1`. If you already have the organizer archive, point `$twiggyArchive` at it and run the same verification.

```powershell
$twiggyArchive = Join-Path ([IO.Path]::GetTempPath()) 'twiggy_genie_v1.zip'
Invoke-WebRequest -UseBasicParsing -Uri 'https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip' -OutFile $twiggyArchive
if ((Get-FileHash -LiteralPath $twiggyArchive -Algorithm SHA256).Hash -ne 'c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f') { throw 'Organizer archive checksum mismatch' }
Expand-Archive -LiteralPath $twiggyArchive -DestinationPath 'data'
npm.cmd ci
npm.cmd run data:validate
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev -- --hostname localhost
```

The storefront is at http://localhost:3000 and the MCP endpoint is at http://localhost:3000/mcp. Orders, payments and deliveries are simulated.

## Catalogue

Discovery, Genie, REST and MCP use one eligible-menu search. Restaurant display names can differ from the organizer's original names. The IDs and order snapshots remain canonical. Run `npm run audit:catalogue` to generate the full audit. [Catalogue integrity](CATALOGUE_INTEGRITY.md)

## Evaluation

The Phase 11.5 evaluation sent all 40 original one-turn intents through the actual Genie chat and authenticated MCP path. These figures are evaluation measurements. Hosted response times vary.

| Metric | Phase 11.5 |
| --- | ---: |
| Task success | **34/40 (85%)** |
| Observed diet, allergen, budget or authorization violations | **0** |
| Mean chat latency | **1.02 s** |
| P95 chat latency | **2.99 s** |
| Average MCP calls per intent | 1.38 |
| Estimated inference cost for the run | USD 0 |
| Incomplete intents | 0 |

Gemini 3.1 Flash-Lite served the model-backed completions on the confirmed free tier. The run recorded zero OpenRouter fallbacks. [Full report](EVAL_REPORT.md) | [Raw summary](eval-summary.json) | [Before-and-after comparison](reports/evaluation-before-after.md)

The independent catalogue audit found zero exact eligible options in the remaining six cases. Pune had no paneer biryani (5). Delhi and Pune had no chicken biryani (15 and 29). Mumbai and Hyderabad had no matching dessert (20 and 34). In Hyderabad, the cheapest eligible pair of chicken biryanis cost ₹456 against a ₹400 saved budget (22). These findings apply to the supplied catalogue and evaluated constraints. [Reproduce the catalogue audit](reports/catalogue-feasibility.md)

The separate local Phase 11.7 experiment also measured 34/40, with slower responses. Its one-time budget approval is experimental and only exists in the local work. This release uses the approval flow described in [Checkout](CHECKOUT.md).

Run `npm.cmd run eval` to validate and inventory the original dataset without using a model. Run `npm.cmd run eval:guardrails` for the separate guardrail and mocked-provider suites. The native concurrency regression uses a fresh empty database when `TWIGGY_DISPOSABLE_CHECKOUT_DB` points at one.

For live evaluation, use a migrated, seeded **disposable loopback PostgreSQL database** and a confirmed free-tier Gemini project. From the project folder, set the following in PowerShell with your local test connection assigned to `$env:TEST_DATABASE_URL`.

```powershell
$env:DATABASE_URL = $env:TEST_DATABASE_URL
$env:TWIGGY_EVAL_DB_URL = $env:TEST_DATABASE_URL
$env:APP_ORIGIN = 'http://127.0.0.1:4340'
$env:TWIGGY_EVAL_ORIGIN = $env:APP_ORIGIN
$env:TWIGGY_EVAL_CHAT_KEY = node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
npm.cmd run build
$twiggyEvalApp = Start-Process -FilePath node.exe -ArgumentList 'node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port','4340' -WorkingDirectory (Get-Location).Path -PassThru -WindowStyle Hidden
```

Once `/healthz` returns successfully, run these from the same terminal so the runner uses the same settings. Generate a report only after a local run has saved a checkpoint. The published report is already available in the fresh clone. It saves a checkpoint after each case and pauses on quota. Rerun the same run name after quota resets to resume. Use `--case=1 --retry-failed` to repeat a particular graded failure, or a new `--run=NAME` for a separate experiment. Close the test server when finished with `Stop-Process -Id $twiggyEvalApp.Id`.

```powershell
npm.cmd run eval:live -- --run=official --delay=5000
npm.cmd run eval:report -- official
```

Live execution uses the same chat handler, provider and MCP tools as Genie. The evaluation bearer alone cannot open chat. The opt-in key and loopback restrictions apply only to the evaluation transport. The report keeps original intents, guardrail tests, mocked providers and incomplete cases separate. [Evaluation report](EVAL_REPORT.md) and [metrics JSON](eval-summary.json)

## Deployment

Prepare the Neon database, configure the canonical Vercel domain and run the release verifier using [DEPLOYMENT.md](DEPLOYMENT.md). GitHub Actions verifies the app with disposable PostgreSQL.

## Verification

Run `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`. The Phase 12 release worktree passed 102 Vitest tests with native PostgreSQL, with two opt-in live-provider tests skipped. All 12 Chromium tests passed against the seeded release build, including checkout, order tracking, authenticated MCP and the storefront accessibility checks. Set `TWIGGY_RUN_CHECKOUT_E2E=1` with a seeded disposable database to run the full browser suite. [Release CI](https://github.com/Harsimran-Dalal/twiggy-genie/actions/runs/52105128416)
