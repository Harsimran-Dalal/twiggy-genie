# Twiggy Genie

Twiggy Genie is a simulated food-ordering app for India AI Open Round 2. The Next.js storefront and Genie chat share commerce services with the authenticated remote MCP server.

## Run locally

Use Node 24, npm 11 or later, and PostgreSQL. Copy `.env.example` to `.env.local` on a fresh clone, then configure a development database and a session secret. See [database setup](DATABASE.md) and [authentication](AUTHENTICATION.md).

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

## Ordering bonuses

Genie accepts common Hinglish requests and editable browser dictation. It learns from delivered orders, adapts suggestions to Kolkata meal times, and shows live simulator progress in chat. Group ordering is gated on the completed mandatory evaluation. [Phase 9 details](PHASE_9.md)

## Evaluation

The Phase 11.5 live run completed all 40 original intents and passed 34 (85%), up from 31 (77.5%). It recorded zero diet, allergen, budget, or unauthorized-order violations. The six unmet cases and their catalogue or budget limits are documented in the reports. [Evaluation report](EVAL_REPORT.md) and [before-and-after comparison](reports/evaluation-before-after.md)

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

Run `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build`. Run `npm run test:e2e` with a seeded disposable database to exercise the real ordering and MCP paths. [Progress and verification](PROGRESS.md)
