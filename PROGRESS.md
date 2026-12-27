# Twiggy Genie progress

## Phase 11.5 | Agent accuracy

Every baseline failure included a rejected city argument. Genie now derives city from the authenticated profile and honors an explicitly requested city through the same shared city policy. Common meal and group requests run through scoped MCP search. Multi-item pricing uses integer paise across the requested quantity. Quantity edits, named restrictions and approval transitions remain separate.

The targeted rerun recovered four of nine failures. The full run completed all 40 and passed 34 (85%), up from 31 (77.5%). CITY_MISMATCH results dropped from 28 to zero. Mean chat latency changed from 2,407 ms to 1,015 ms and p95 from 3,971 ms to 2,987 ms. No safety violations were observed. The six remaining failures keep the original scoring and reflect unavailable catalogue dishes or budget limits. [Failure analysis](reports/evaluation-failure-analysis.md) and [measured comparison](reports/evaluation-before-after.md)

Lint, strict type checking, the production build and all 12 Chromium tests passed. The standard Vitest suite passed 100 tests with three environment-gated skips. The dedicated native run passed the checkout concurrency test, and the real MCP smoke passed all eight tools and the ownership and guardrail checks.

## Phase 11 | Deployment readiness

Vercel deployment instructions, server environment guidance, production migration and seed steps, GitHub Actions CI and the deployment verifier are in place. On Vercel, the runtime requires pooled Neon hostnames and forces full TLS verification for Neon connections. Vercel MCP found no matching Twiggy Genie project in the connected account.

A clean npm install, lint, strict type checking, 85 Vitest tests and the production build passed. A separate Vercel-style build passed without credentials or the catalogue and eval directories. The CI organizer download matched its pinned SHA-256. Two optional provider tests were skipped in Vitest. The seeded disposable database validated 120 restaurants, 3,000 dishes, all original IDs and seven allergen categories after two seed runs. The production-build verifier passed the public routes, exact eval token contract, all eight MCP tools, streaming chat, persistent authentication and cart, process restarts, checkout, SSE reconnection, polling and logout. The client bundle scan found no configured secret values in 56 assets. All 12 Chromium tests passed against the production build. The GitHub workflow has not run on GitHub. [Deployment guide](DEPLOYMENT.md)

The audit uncovered a rupee/paise mismatch in the Phase 10 runner. Its earlier aggregate results are historical only. The runner now sends rupees and checks the stored budget before sending each chat turn. The corrected live run completed all 40 intents and passed 31 (77.5%), with 33 live Gemini cases and no observed diet, allergen, budget, or unauthorized-order violations. [Current evaluation evidence](EVAL_REPORT.md)

## Phase 10 | Historical evaluation

The request-budget correction in Phase 11 superseded these aggregate figures.

Completed all 40 organizer intents against the production build on a disposable PostgreSQL instance with real authenticated MCP. The grader passed 29 of 40 (72.5%). Thirty-three completed with a live model call and seven used deterministic Genie paths. No diet, allergen, budget, or unauthorized-order violation was observed. The original run exceeded the minimum 25 completions. A quota interruption and provider timeouts were checkpointed and resumed. Five provider attempts lacked complete cost telemetry, so the aggregate cost is unknown.

Intent 1 initially asked for clarification because an allergen-list boundary misread the user's separate diet clause. The corrected run called MCP search once and showed three eligible dishes. Intent 6 verified the missing Spice House 7 without substituting or renaming R007. Intent 5's requested second challenge was unmet under its supplied INR 400 budget. The separate checkout suite verified the INR 2001 challenge and single placement under a concurrent race.

The additional guardrail suite passed 36 checks and the mocked-provider suite passed 17. Formatting, lint, strict type checking and the production build passed. The standard Vitest run passed 83 tests with three environment-gated tests skipped. The native checkout race also passed in the dedicated guardrail run. All 12 production Chromium tests passed. [Evaluation report](EVAL_REPORT.md) and [per-case evidence](eval-results.json).

## Phase 9.5 | Application performance

The storefront now keeps the sidebar and cart badge mounted across route changes. Menu-card prefetching is disabled in bulk, Discover sends compact card summaries, search debounces typing while allowing immediate submission, and the read-only cart snapshot uses one owned SQL statement. Genie defers WebGL until idle and batches streamed text. Its authenticated MCP client reuses only the static tool descriptions. Hidden tabs suspend live order tracking until visible again.

Local production router-cold navigation improved from 348 to 332 ms at the median and from 826 to 515 ms at p95. Warm median moved from 319 to 324 ms and p95 from 458 to 817 ms. Development warm median improved from 818 to 441 ms. Development cold p95 rose from 1,062 to 1,936 ms, with the longest waits on first-time route compilation. Results and measurement limits are in [PERFORMANCE.md](PERFORMANCE.md).

Formatting, lint, strict type checking and the production build passed. Vitest passed 73 tests with two optional live-provider tests skipped. All 12 Chromium tests passed on a fresh PostgreSQL fixture, including desktop/mobile accessibility, authenticated search, checkout confirmation and live tracking. The real MCP smoke passed all eight tools. The performance work is ready to hand off to Phase 10 evaluation, with warm navigation still over target and deployed and provider timings unverified.

## Conversation history and navigation

The desktop Recent conversations sidebar and the mobile Recent drawer now offer a confirmed, account-scoped history clear. The operation deletes conversations and their dependent messages and tool activity. It preserves the cart, orders and profile, and refuses deletion while an active reply is in progress.

Discover now reads eligible catalogue rows once for both categories and results. Menu and cart work run concurrently, saved-order retrieval starts as soon as the conversation is known, and storefront links prefetch on pointer or keyboard intent. Local production-build navigation samples after prefetch ranged from 329 to 358 ms. Remote database latency was not benchmarked.

Formatting, lint, type checking and the production build passed. Vitest passed 73 tests with two opt-in provider checks skipped. All 12 Chromium tests passed, including confirmation cancel, mobile deletion, reload persistence and preservation of a placed order.

## Phase 9 | Ordering bonuses

Implemented common Hinglish ordering, opt-in browser dictation and speech synthesis, delivered-order memory, Kolkata meal suggestions and live in-chat order progress. Onion and garlic exclusions are held as unverified restrictions because the catalogue lacks ingredient-level data. Voice drafts require explicit manual approval before checkout. Group ordering stays deferred while mandatory M6 evaluation evidence is outstanding. [Phase 9 behavior and manual checks](PHASE_9.md)

Formatting, lint, type checking and the production build passed. Vitest passed 72 tests, with two opt-in provider tests skipped. All 12 Chromium tests passed against disposable PostgreSQL. The speech fixture covered permission denial, editable text, read aloud and blocked dictated approval. After clicking the approval button, the browser opened the real SSE stream and received the persisted ACCEPTED status without a reload. Playwright MCP also verified the unsupported microphone fallback and checked the 390-pixel timeline and composer for overflow.

## Phase 8.8 | Catalogue integrity

The offline audit covered 120 restaurants and 3,000 dishes in all six cities. It detected 44 unsupported branding claims and 15 cases where the old generic cover could imply an unlisted dish. All 44 received stable display aliases. All 120 current representative selections map to a menu family. The five source data files match the organizer ZIP byte for byte.

Search, menu filters and Genie now use authoritative menu rows and share the commerce matcher with REST and MCP. Bengaluru dosa went from five restaurants to R001 and R085 with seven and eight eligible matches under the unrestricted audit profile. All 276 city and dish-family checks passed both in the offline report and against seeded PostgreSQL-compatible storage in the integration suite.

Formatting, lint, type checking, audit and production build passed. Vitest passed 68 tests, with two opt-in provider tests skipped. All 11 Chromium end-to-end tests passed with three workers against disposable PostgreSQL. The catalogue browser test checked authenticated REST and real Streamable HTTP MCP parity plus both misleading venue questions in Genie. [Catalogue report](CATALOGUE_INTEGRITY.md)

Playwright MCP inspected all 11 requested terms and exercised all 14 category buttons visible for the Bengaluru test profile on mobile. Positive results showed dish-family images, match counts and independent price and ETA figures. The city switch to Mumbai returned four eligible biryani restaurants. The [local screenshot gallery](.playwright-mcp/catalogue-review.html) includes the corrected discovery, menus and food asset review.

## Structured Genie recommendations

Genie now streams a short response and real catalogue cards. Explicit card actions carry the exact dish ID. Comparison results are grounded in the same cuisine and normal account restrictions. Chai and straightforward spicy-food requests get a response grounded in the search result. See [the recommendation flow](GENIE_RECOMMENDATIONS.md).

Production build, formatting, lint and type checking passed. Vitest passed 65 tests, with two live provider tests skipped. All 10 Chromium tests passed against disposable PostgreSQL. An authenticated browser test checked the menu, the chilli and allergen filters, unavailable chai, exact selection from duplicate Rava Upma names, and all card actions. It checked MCP activity and the stored cart after each action.

## Genie mascot art direction

Genie now has a continuous curved silhouette, a fluted chef hat, glossy eyes with moving eyelids, articulated hands, and a gold serving bowl with soft reflections. The first greeting uses the signed-in first name when available. The chat pose follows typing, actual search activity, structured results, and successful checkout. The WebP fallback is a render of the same model.

The production build, formatting, lint and strict type checks passed. Vitest passed 65 tests with two opt-in provider tests skipped. All nine Chromium tests passed against disposable PostgreSQL, including accessibility, checkout, reduced motion and unavailable WebGL. The manual responsive and chat sweep before the final spacing and wave adjustments covered seven widths from 360 to 1920 pixels. It observed search, presentation and celebration through real MCP and simulated checkout. The final desktop capture showed 24.1 paints per second, zero offscreen paints and successful resume. The compact chat canvas stopped painting after the celebration settled in the earlier run. Final mobile and fallback verification used the automated Chromium tests. Screenshots are in the local `.playwright-mcp/genie-review.html` gallery. Physical device performance remains unmeasured.

## Phase 8.5 | Interactive storefront

[Frontend notes](FRONTEND.md) and [image credits](IMAGE_CREDITS.md) cover the component boundaries and asset sources. The landing page, authenticated workspace, discovery, menus, checkout, history, tracking and account screens share a new visual system. Chat shows actual tool timings and recommendation cards. Reopening a conversation uses saved dish IDs and current eligible catalogue data. The existing JSON metrics field stores those IDs. No SQL migration was required.

Verification on a disposable native PostgreSQL cluster passed formatting, ESLint, strict type checking and the production build. Vitest passed 65 tests, including local photo coverage for all 3,000 dishes, with two opt-in live provider tests skipped. Seven Chromium end-to-end tests passed, including selected axe checks, mobile cart editing, confirmation, double approval, conversation title restoration and tracking. The manual Playwright MCP journey used a fresh Bengaluru account, an actual MCP menu result, quantity two, an INR 686 preview, explicit approval and simulated tracking. Browser evidence stays local in the ignored Playwright directory. No production data changes, push, deployment or Phase 9 work.

The local review gallery is `.playwright-mcp/review.html`. Chromium checks covered 360x800, 390x844, 430x932, 768x1024, 1366x768, 1440x900 and 1920x1080 for Genie, discovery, restaurant, home and cart. The final sweep found no page overflow, broken loaded images or composer overlap with the bottom bar. Reduced motion showed the static image without a canvas. The recent drawer showed distinct titles after reload. Earlier cart polling recorded connection failures and 401s across disposable server resets. A fresh monitored discovery through checkout preview run had no failed HTTP responses or console errors. Physical mobile keyboards, Safari and Firefox remain unverified.

## 2026-12-26 IST · PostgreSQL TLS warning in local development

The PostgreSQL driver warned on its legacy SSL aliases during the first Discover database request. The runtime and maintenance pools now explicitly map those aliases to full verification when standard node-postgres semantics apply. Verified read-only queries over authorized client TLS on both the configured pooled and direct Neon endpoints, with no alias warning.

## 2026-12-26 IST · Phase 8 storefront and workspace

Rebuilt the landing and account screens and added authenticated onboarding, discovery, restaurant menus, cart, order history, and food preferences. The chat now has recent threads, a structured recommendation view, real tool activity, browser dictation, responsive cart controls and visible confirmation. Order tracking uses the existing live status feed and polling fallback. “Order my usual” shows the latest non-cancelled order so the user can choose which lines to add at current prices.

Menu and standalone cart controls use the existing authenticated commerce API. Genie continues to use real MCP for search, cart changes, previews and placement. Cart updates synchronize immediately from chat events and between supported browser tabs. Focus and periodic reads reconcile changes from other clients.

Playwright MCP inspection covered desktop and mobile layouts against the production app with disposable PostgreSQL. The inspection identified a missing favicon request and an overly tall mobile conversation rail. Added the icon, compacted the mobile controls and anchored the desktop composer to the workspace. [Workspace guide](GENIE.md)

Final verification passed formatting, lint, strict type checking, the production build, 55 Vitest tests and seven Chromium tests. The browser suite ran axe checks and exercised mobile onboarding, menu ordering, quantity edits, confirmation, tracking, history and reordering. Playwright MCP confirmed that the composer fits at 1440 × 900 and 390 × 844, and the desktop panel and mobile drawer showed the same ₹343 cart. The final inspected browser context recorded no console errors. Two opt-in live inference checks were skipped.

## 2026-12-26 IST · Phase 7 conversational agent

Added the protected `/genie` chat, session-authenticated streaming `POST /api/chat`, persisted transcripts and tool journals, and the real authenticated MCP client. Gemini and OpenRouter are wired through the Vercel AI SDK. Recommendations render from guarded MCP data. The server handles separate first and high-value approvals and holds encrypted MCP confirmation handles. [Architecture and verification](GENIE.md)

- Tested clarification, retained dietary, allergen, budget and ETA restrictions, quantity edits, a less-spicy paneer swap, cross-user denial, safe provider failover, and tracking and cancellation through the real MCP transport.
- Formatting, lint, strict type checking, the production build, 55 Vitest tests and five Chromium tests passed. The build ran without an accessible database. Browser and native PostgreSQL verification used a seeded disposable loopback database. After the owner reported a local chat error, applied `0005_genie_conversations.sql` to the configured Neon database and verified the chat columns through the pooled and direct connections.
- Live Gemini and OpenRouter checks are opt-in and were skipped during verification.
- A local discovery request failed before inference because the active Gemini model setting differed from the Phase 7 default. Corrected the local model setting and verified HTTP 200 from Gemini's model metadata endpoint. Live response generation still needs a browser retest.

## 2026-12-26 IST · Local MCP setup

The configured Neon database was missing the authentication rate-limit table. Applied the pending repository migrations and verified that `auth_rate_limits` and `api_tokens` are available through the pooled connection. Added the project-directory command to [MCP.md](MCP.md). The user's local terminal remains the place to issue and display the evaluation token.

## 2026-12-25 IST · Phase 6 remote MCP

Verified the installed official TypeScript SDK version 1.32.3 and hardened the existing stateless Streamable HTTP route. All eight tools share commerce services and return typed data, typed errors and readable summaries. Added `npm run smoke:mcp` and exact client setup instructions. [Transport, smoke and client setup](MCP.md)

| Check | Result |
|---|---|
| Production-style smoke | Passed at `http://localhost:3000/mcp` against a production build with disposable PostgreSQL 18.7. The official SDK minted evaluation credentials and exercised all eight tools, forged confirmation rejection, replay rejection, tracking and cancellation. |
| Authorization | Verified bearer authentication, invalid and expired credentials, revocation after initialization, cookie-only rejection, hostile Origin denial, authorized verb handling, body limits, concurrent cart isolation, and cross-user order denial. |
| Guardrails | Verified R001/D0001 checkout, forged price rejection, optional cart removal, a peanut exclusion and the Jain restriction. |
| Regression suite | 45 Vitest tests, four Chromium tests, strict type checking, lint, formatting and the production build passed. |
| Hosted verification | The Vercel target remains to be verified after deployment. |

## 2026-12-25 IST · Phase 5 checkout and order simulator

Completed the checkout preview payload, browser approval flow, shared order transaction and authenticated live tracking. The simulator records deterministic stages from persisted timestamps, and the browser uses 20-second SSE windows with reconnect and polling fallback. See [CHECKOUT.md](CHECKOUT.md) for the transaction, approval boundary and verification steps.

| Check | Result |
|---|---|
| Checkout and approval | Verified missing, forged, expired, foreign, superseded and replayed confirmations, stale cart and catalogue changes, both budget checks, and the exact INR 2,000 and INR 2,001 boundary. |
| Concurrent placement | Two native PostgreSQL 18.7 connections were observed waiting on the same cart lock. Releasing it produced one committed order and one rejected duplicate. |
| Status and cancellation | Verified deterministic dispatch and delivery, terminal cancellation, denial after dispatch, and that a denied late cancellation preserves accrued order history. |
| Browser and transport | Four Chromium tests passed against the production build, including the browser's second approval, live SSE status, forced polling fallback and cancellation. Existing MCP Streamable HTTP coverage also passed. |
| Verification scope | 45 Vitest tests, production build, lint, formatting and strict type checking passed. Native PostgreSQL and browser testing used a disposable loopback database. The configured Neon database was preserved. |

## 2026-12-25 IST · Phase 4 commerce

Implemented the shared catalogue, cart, preview, checkout and order-status services. REST exposes the catalogue and cart operations. The authenticated MCP endpoint exposes all eight competition tools with typed success and error schemas. [Commerce API and assumptions](COMMERCE.md) · [Guardrail coverage](GUARDRAIL_COVERAGE.md)

| Check | Result |
|---|---|
| Catalogue | Verified the original 120 restaurants, 3,000 dishes, six cities, nine closed restaurants, 40 evaluation intents and seven allergen categories. No source rows or IDs changed. |
| Guardrails | The deterministic suite covers profile and cart restrictions, aliases, R001/D0001 dietary checks, fraudulent price inputs, current price and availability, strict and inclusive budgets, and the actual R007/R023 source descriptions. |
| Checkout and MCP | Overlapping isolated placement requests created one order. The real SDK validated the eight published schemas and completed an authenticated menu, cart, preview, placement, tracking and cancellation flow. |
| Verification | 38 Vitest tests, three Chromium smoke tests and the production build passed. Database generation reported no schema drift after the additive cart-restrictions migration. |
| Live setup | The migration and ordering tests ran on disposable PostgreSQL. The configured Neon database was preserved. Application of the new migration to Neon, multi-connection Neon verification and Genie's human-interface approval flow remain pending. |

## 2026-12-25 IST · Phase 3 authentication

Shipped signup, login, logout, durable browser sessions, protected profile reads and edits, and public evaluation token issuance. The authenticated `/mcp` endpoint supports SDK initialization over Streamable HTTP. Commerce tools remain a later integration. Configuration and delivery fallbacks are in [AUTHENTICATION.md](AUTHENTICATION.md).

| Check | Result |
|---|---|
| Password and session handling | Argon2id hashing, digest-only storage, secure hosted cookie flags, seven-day expiry, session rotation, revocation and expiry rejection passed in the route integration suite. |
| Profile and eval isolation | Tests verified scoped reads and writes, CSRF rejection, email reauthentication, separate identities for identical evaluation requests, all four diets, and the exact token response. |
| MCP | The official SDK initialized and listed tools over loopback HTTP using a freshly minted token. Invalid and expired credentials were rejected. |
| Application checks | 19 Vitest tests and two production Chromium tests passed. Lint, formatting, strict type checking and the production build passed. Drizzle Kit detected no pending schema changes after generation. |
| Live Neon setup | The new migration was exercised on disposable PostgreSQL. Live application setup requires a server-side `SESSION_SECRET` and application of the migration to the intended Neon branch. The configured Neon database was not changed during this phase. |

## 2026-12-25 IST · Phase 2 database

Implemented all 18 requested tables and added the Phase 2 schema and commerce-invariant migrations after the original catalogue migration. The schema covers scoped credential digests, ownership, versioned carts and profiles, expiring previews, exact integer paise amounts, immutable order snapshots, Genie records and evaluation records. [DATABASE.md](DATABASE.md) covers the schema, Neon credentials and maintenance commands.

| Check | Result |
|---|---|
| Source integrity | The local ZIP matches the documented SHA-256. All six extracted files match their archive entries byte for byte. |
| Source validation | Passed with 120 restaurants, 3,000 dishes, 40 intents, six cities, nine closed restaurants and seven allergen categories. The source rows and IDs were preserved. |
| PostgreSQL integration | Passed all six integration tests against disposable in-process PostgreSQL. The suite applies migrations, seeds twice, validates exact IDs and assignments, and checks seed preservation of user data, ownership constraints, versioning, expiry, approval state and snapshot immutability. An initial run exposed SQL ordering for the dish and restaurant composite key. The corrected migration passed. |
| Application verification | Lint, Prettier, strict type checking, all 11 Vitest tests, production build and one Chromium smoke test passed. Drizzle Kit reported no pending schema changes after generation. |
| Neon environment | The owner reported successful migration and seeding after configuring Neon. A subsequent read-only `npm.cmd run db:validate` passed on the configured runtime URL with 120 restaurants, 3,000 dishes, 25 dishes per restaurant, original IDs and assignments, and seven allergen categories. The separate Neon test target and Vercel runtime remain unverified. |

The database portion of Phase 2 is complete. Web authentication, editable profiles and evaluation token HTTP issuance still need implementation.

## 2026-12-25 IST · Phase 1 foundation

The `twiggy-genie` Next.js application lives at the repository root. The home page and `GET /healthz` work on Node 24. The health endpoint reports process liveness. Database and catalogue readiness will be wired into the endpoint when their deployment checks are implemented.

| Check | Result |
|---|---|
| Dependencies | Stable registry releases were checked for engines and peer ranges, and npm installed with strict peer checks. A clean offline `npm ci` reproduced the lockfile. Next.js 16.5.3 uses React 19.3.1 and TypeScript 6.0.3. AI SDK 7.1.20, Google 4.0.149, OpenRouter 3.1.0 and MCP SDK 1.32.3 resolved together. |
| Dependency audit | The final npm install reported zero advisories after a scoped esbuild override under Drizzle Kit's legacy loader. ESLint 9.39.5 is deprecated upstream and remains the compatible major for the pinned Next.js import, React and accessibility plugins. |
| Code checks | `npm run lint`, `npm run format:check`, `npm run typecheck` and all five Vitest tests passed. |
| App startup | `npm run build` passed with all database URLs pointed at an unreachable loopback endpoint. The development server returned HTTP 200 for both `/` and `/healthz`. |
| Browser smoke | Playwright passed its Chromium test against the production server at a 390 px viewport, including the home-to-health link, HTTP 200 and the no-store JSON response. The Windows sandbox run stalled during process shutdown after the assertion passed. An approved rerun outside the sandbox completed with exit code 0. |
| Catalogue | The original archive is preserved. The existing checker passed in the extracted directory. `npm run db:seed -- --validate` accepted 120 restaurants and 3,000 dishes. All 430 source dishes with spice level zero retain that value. |
| PostgreSQL | `npm run db:generate` produced the initial catalogue migration without connecting to a database. Applying migrations and validating two seed runs remain pending against a dedicated database. |
| Environment | The placeholder-only `.env.example` documents local settings. The app startup path leaves PostgreSQL and provider clients uninitialized. Existing local credentials were preserved. A scan of the production client chunks found no references to the checked server-secret variable names. |

Version decisions also used the [Next.js installation guide](https://nextjs.org/docs/app/getting-started/installation) and the [OpenRouter provider compatibility guide](https://github.com/OpenRouterTeam/ai-sdk-provider).

### Local commands

```powershell
Set-Location -LiteralPath 'D:\Twiggy Genie'
npm.cmd ci
npm.cmd run dev
```

Open `http://localhost:3000` or run `Invoke-RestMethod http://localhost:3000/healthz` in a second terminal. For production-mode verification, stop the dev server, then use `npm.cmd run build` followed by `npm.cmd run start`. To run the browser smoke test, install Chromium once with `npm.cmd exec -- playwright install chromium`, build the app, and run `npm.cmd run test:e2e`.

### Phase 1 handoff

- Confirm separate development and test PostgreSQL targets before applying the catalogue migration. `db:migrate` and `db:seed` use the configured direct `DATABASE_URL_UNPOOLED`. The read-only local validator is available via `npm.cmd run db:seed -- --validate`.
- Phase 2 adds identity, profiles and eval token issuance. Remote MCP, commerce flows, live-provider tests and deployment remain later milestones.

## Planning baseline

| Area | Observed status |
|---|---|
| Repository | Git initialized on `main` with no commits or remotes. The starter files were untracked. Git required a command-scoped `safe.directory` option in the workspace sandbox. |
| Starter files | Existing `AGENTS.md`, `Twiggy-Vercel-Playbook.md`, `.gitignore` and `scripts/check-data.mjs` were inspected. The playbook, checker and ignore rules were preserved. |
| Toolchain | Node 24.12.0, npm 11.19.1 and Git 2.45.2.windows.1 are available. GitHub CLI, Vercel CLI, Docker and psql were not found on this shell's PATH. They are optional if equivalent workflows or hosted databases are used. |
| Environment files | A local `.env` exists and is ignored. `.env.local` is also covered by the ignore rules. `.env.example` is absent and its path is eligible for tracking. Credential contents and connectivity were not checked. |
| Supplied dataset | Local ZIP includes a README, two catalogue CSVs, two catalogue JSON files and evaluation intents JSON. SHA-256 matches the playbook. Extraction to the standard workspace data directory is pending. |
| Dataset validation | Existing checker passed from a temporary extraction. It reported 120 restaurants, 9 closed, 3,000 dishes, six cities, 40 intents and 13 distinct texts. It also asserts unique IDs, 25 dishes per restaurant and the R001/D0001 relationship. |
| Application verification | Pending. There is no app scaffold, package manifest or npm lockfile. Type checking, lint, Vitest, Playwright, production build, database tests, MCP HTTP smoke, provider calls and live evals have not run. |

## Missing prerequisites by phase

| When needed | Prerequisite or unverified dependency at planning time |
|---|---|
| Phase 1 | Create the scaffold, package manifest, lockfile and placeholder `.env.example`. Verify stable dependencies and Playwright browser availability as the test setup is added. |
| Phase 2 | Extract the supplied v1 JSON under `data/twiggy_genie_v1`. Confirm distinct PostgreSQL development and test targets and their connection settings. Test isolation must be in place before database integration runs. |
| Phase 5 | Confirm valid server-only Gemini and OpenRouter keys, free-tier eligibility and quotas, compatible tool calling on both configured providers, application session secrets and a trusted MCP origin. Existing local configuration is unverified. |
| Phase 6 | Select an isolated simulator environment and define eval run limits. Credentials, provider quotas and real-model access remain unverified. |
| Release | Obtain owner authorization for any push or deployment. Confirm the public repository, Vercel project, production Neon target, official rubric details and applicable submission deadline. |

## Manual dataset verification

From the repository root in PowerShell, compare the hash with the playbook and run the existing checker using a temporary extraction.

```powershell
Get-FileHash -LiteralPath '1797832421911-twiggy_genie_v1.zip' -Algorithm SHA256
$twiggyVerify = Join-Path ([IO.Path]::GetTempPath()) ('twiggy-verify-' + [guid]::NewGuid())
Expand-Archive -LiteralPath '1797832421911-twiggy_genie_v1.zip' -DestinationPath $twiggyVerify
node scripts/check-data.mjs (Join-Path $twiggyVerify 'twiggy_genie_v1')
```
