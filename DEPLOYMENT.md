# Deploy Twiggy Genie to Vercel

Twiggy Genie runs as one Next.js project with Node 24 and a Neon production branch. Prepare the branch and verify a disposable deployment before making the canonical production URL available to judges. The repository's CI checks the application without hosting credentials or AI keys.

## Project settings

- Select **Next.js**, repository root, Node.js **24.x**, `npm ci` for install and `npm run build` for build. Keep migrations and seeds as separate maintenance commands. Enable Fluid Compute and confirm the function duration limits accommodate the 60-second chat and 30-second order-events route budgets. Choose a function region close to the Neon primary region. [Vercel function settings](https://vercel.com/docs/functions/configuring-functions)
- Use one canonical public HTTPS domain for the storefront and judges. Set `APP_ORIGIN` to that exact origin, with no path. Browser mutations compare against it, and Genie calls its authenticated MCP endpoint at that origin. Use a separate, correctly configured origin and Neon branch for staging.
- In Deployment Protection, make the **canonical production domain** accessible anonymously. Standard Protection can protect preview and generated deployment URLs while leaving the production domain public. Give judges the canonical URL, and confirm Vercel Authentication, password gates and firewall rules allow `POST /api/eval/token` and `POST /mcp`. The app issues its own scoped bearer and returns a JSON challenge when it is absent. [Vercel Deployment Protection](https://vercel.com/docs/deployment-protection)
- If production releases must be manual, review Vercel's Git integration before connecting the repository or merging release commits. The GitHub workflow in this repository only verifies the code.

## Server environment

Use the names from [.env.example](.env.example). Keep credentials in server-side settings and local ignored configuration. Never pass them to the browser or copy them into a CI workflow.

| Variable | Production setting |
|---|---|
| `APP_ORIGIN` | Canonical HTTPS origin. |
| `DATABASE_URL` | Neon pooled connection with the `-pooler` hostname. Twiggy enforces a pooled host and full TLS verification for Neon runtime connections on Vercel. |
| `SESSION_SECRET` | Stable random secret, at least 32 characters. Configure and rotate through the secret store. Rotating it invalidates outstanding sealed chat approvals and changes rate-limit digests. |
| `GEMINI_API_KEY` | Direct Gemini key for a confirmed free-tier project. |
| `OPENROUTER_API_KEY` | OpenRouter key for the free router. |
| `GEMINI_MODEL`, `OPENROUTER_MODEL` | `gemini-3.1-flash-lite` and `openrouter/free`. |
| `AI_PRIMARY`, `AI_FALLBACK`, `FREE_MODE_ONLY` | `gemini`, `openrouter`, and `true`. |
| `DELIVERY_SPEED_KMH` | Optional, defaults to 20. |
| `DATABASE_URL_UNPOOLED`, `TEST_DATABASE_URL` | Maintenance and test shells only. Use a direct Neon endpoint for migration and a separate disposable database for tests. |

Use standard TLS options from Neon with `sslmode=verify-full`. Do not define `TWIGGY_EVAL_CHAT_KEY` on the hosted project. Evaluation chat with an opt-in bearer is enabled only on loopback with a loopback test database. Public eval tokens remain available for MCP. [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)

## Migrate and seed the production branch

Run these commands from a trusted operator shell only after approval for that database change.

1. In Neon, identify the intended project, branch, database and role. Use a production branch separate from staging. Take a recoverable backup or confirm a restore point before changing an existing database.
2. Set `DATABASE_URL_UNPOOLED` to that branch's direct connection, and `DATABASE_URL` to the pooled endpoint for the same database. Keep both in an ignored environment setup. Use a role authorized to apply the migration for the direct connection.
3. Verify the organizer archive against SHA-256 `c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f`. Extract its original JSON files into `data/twiggy_genie_v1` for the maintenance shell. The Vercel application reads seeded records and has no need for the archive or evaluation fixtures.
4. Apply the tracked migrations, seed the original catalogue IDs and validate the resulting counts and relationships.

```powershell
npm.cmd ci
npm.cmd run data:validate
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run db:validate
```

Run a single migration operator per release. Seeding is idempotent and does not replace existing catalogue changes or user data. A validation failure blocks release. Promote the application only after the database is at the compatible migration level. Reverting a Vercel deployment does not revert a database migration. [Database instructions](DATABASE.md)

## Verify the release

Run each command from the repository folder. Substitute the actual canonical HTTPS origin.

```powershell
npm.cmd run verify:deploy -- https://YOUR-PRODUCTION-DOMAIN
npm.cmd run verify:deploy -- https://YOUR-STAGING-DOMAIN --exercise
```

The default verification checks the public landing and JSON health response, anonymous chat denial, and JSON bearer challenges across MCP methods. It treats redirects, Vercel sign-in pages and non-JSON MCP failures as errors. `/healthz` measures process liveness only. Run `--exercise` on a disposable simulator first. It creates test accounts, exercises the exact public eval token response and all eight MCP tools with the official SDK, and verifies session authentication, streamed chat, checkout, order SSE reconnect and polling. It places and cancels simulated orders. It performs no provider calls and does not print credentials. Run that mode on the production simulator only when authorized to write those test records.

For local cold-start verification, build the app, set a disposable loopback `DATABASE_URL` and a test `SESSION_SECRET`, then migrate and seed using matching local credentials. Choose an unused port.

```powershell
$env:TWIGGY_VERIFY_DISPOSABLE = '1'
npm.cmd run verify:deploy -- http://127.0.0.1:4352 --exercise --local-build
```

The local verifier stops and restarts the production app with the same PostgreSQL database. It checks that the same browser session, conversation, cart and order work across process restarts. The order stream's 20-second window closes with a reconnect signal, and the next request derives progress from persisted timestamps. The browser can use REST polling if an SSE connection is interrupted.

The CI workflow downloads the hash-pinned organizer fixtures, uses its own disposable PostgreSQL service and verifies the local production build. It does not deploy or use production credentials. A hosted deployment still needs the public smoke checks and a separate signed-in model-backed chat check to confirm the configured provider keys and streaming behavior from the canonical domain.
