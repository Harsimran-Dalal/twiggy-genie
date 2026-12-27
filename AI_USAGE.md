# AI usage

Record actual assistance and human decisions separately. Add dates, commands, outcomes and a revision identifier only when observed. Mark proposed changes, unreviewed decisions and unrun checks explicitly. Keep credentials, private traces and eval tokens out of this log.

## Phase 12 | Documentation cleanup

The owner requested a shorter public repository. The assistant identified redundant planning and phase notes, moved current recommendation and preference behavior into the Genie guide, and updated references. The previous documents remain available in Git history. The public cleanup was prepared in the release worktree with the local Phase 11.7 files preserved.

## Phase 11.5 | Agent accuracy

### Human instructions

The owner requested investigation of all nine baseline failures, independent regression tests, unchanged organizer expectations, and free-tier targeted and full reruns. GitHub and the deployed site are outside this change.

### AI assistance

The assistant traced the sanitized tool failures to city arguments crossing the model boundary. It checked geographic and dietary availability against the unchanged source catalogue, removed city selection from provider tools, and added scoped meal searches, portion-aware budget checks and context-based cart edits. Existing checkout authorization still runs through the same commerce services.

The first regression run caught an ambiguous quantity pattern that intercepted a Jain diet change. The diet command now takes precedence. An initial evaluation launch also used mismatched loopback ports and submitted no chat turns. The final run uses the same port for the runner and app. [Failure analysis](reports/evaluation-failure-analysis.md)

## Phase 11.1 | Public repository review

### Human instructions

The owner authorized a commit and non-force push to the specified public repository after review. Use the owner's identity for the Git commit and omit AI co-author and contributor credit.

### AI assistance

The assistant confirmed the empty public destination and found no prior local commits. It reviewed the publishable release, expanded ignore rules, documented the organizer archive setup, and replaced the CI database password literal with a generated credential for its disposable database.

## Phase 11 | Deployment readiness

### Human instructions

The owner requested a Vercel and Neon readiness audit, reproducible CI, a deployment verifier and explicit migration and seed instructions. Production database changes, publishing code and public deployment require separate authorization.

### AI assistance

The assistant used Vercel MCP to check relevant documentation and look for a matching project. The connected account returned no matching Twiggy Genie project. The assistant added the CI workflow, verified that the pinned organizer download matches the supplied archive, and exercised the deployment verifier against a disposable database from a clean lockfile install. The local verifier confirmed that sessions, cart and Genie state survive a restart and that reconnecting to order SSE reads persisted progress.

The assistant found that the prior evaluator sent the already-converted paise field back to a rupee-based HTTP endpoint. It corrected the wire unit and added an independent persisted-budget check, preserved the earlier evidence separately and reran the original intents with fresh evaluation accounts. [Deployment guide](DEPLOYMENT.md) and [evaluation evidence](EVAL_REPORT.md)

## Phase 10 | Evaluation

### Human instructions

The owner requested all original evaluation rows, an end-to-end run with quota-aware resume, separate adversarial and mocked-provider results, and evidence for a genuine failure and rerun. The owner confirmed the configured Gemini project is on the free tier and authorized Gemini with OpenRouter's free fallback.

### AI assistance

The assistant inspected the organizer data, preserved each row by ID, and implemented a loopback-only evaluation entry into the existing chat handler with an opt-in key and an evaluation bearer. The runner verifies persisted tool executions, cart state and orders using fresh test accounts. It records structured evidence without tokens, approval handles or raw provider errors. [Evaluation report](EVAL_REPORT.md)

The assistant reproduced intent 1's false allergen clarification on the live system. It fixed the parser's handling of first-person diet clauses, ran a distinct unit regression for the pattern, and reran the official intent against the real MCP search. The archive investigation confirmed Spice House 7 is absent and no catalogue changes were made. [Machine-readable results](eval-results.json)

## Phase 9.5 | Application performance

### Human instructions

the owner asked the assistant to diagnose the page delays, measure development and production first, optimize the existing experience, repeat the same routes, and pause before Phase 10.

### AI assistance

The assistant recorded the baseline using Chromium and disposable PostgreSQL, inspected the navigation and commerce request paths, and then implemented the persistent shell, smaller catalogue payloads, shared cart reads, deferred WebGL, batched stream updates and bounded MCP metadata caching. The assistant built route and database measurement scripts and published the raw data and comparison in [PERFORMANCE.md](PERFORMANCE.md).

The assistant ran lint, formatting, strict type checking, the production build, Vitest, Chromium and the official SDK smoke. A browser assertion was updated to select the visible searchbox after App Router retained an inactive route. Reusing a previously exercised database triggered the genuine signup throttle during one retest. A fresh disposable database passed all 12 browser tests without changing the application limits. Playwright MCP inspected the desktop Discover and mobile chat. No deployed performance, real model latency, new hosting setting or competition score was recorded.

## Conversation history and navigation

The owner asked for a user-controlled history clear and less navigation delay. The assistant added a confirmed, same-origin session-authenticated delete scoped to the signed-in user. The deletion transaction protects active turns and relies on existing cascades for messages and tool activity. Cart, profile and order records are independent. It verified the confirmation in Chromium against disposable PostgreSQL.

The assistant removed duplicate Discover reads, loaded menu and cart data concurrently, and prefetched navigation on intent. Three local production-build samples with prefetch completed in 329 to 358 milliseconds from click to destination heading. These are observations on loopback, with no remote Neon timing baseline.

## Manually typed cart commands

The owner reported that pressing Enter appeared to replace a manually typed dish ID with ?selected dish.? The assistant isolated the substitution to chat-bubble formatting and preserved the original text for explicit typed add commands. It added a browser assertion for the actual request body and kept the existing MCP checks. Rejection text now names the active delivery or spice limits without attributing the rejection to an unverified cause.

## Phase 9 | Ordering bonuses

The owner requested Hinglish ordering, browser voice, delivered-order memory, Kolkata meal recommendations, live chat tracking and a mandatory-feature gate for group ordering. The assistant reused the authenticated MCP client and existing checkout approvals. It treated onion and garlic as unverified ingredients, kept voice transcripts editable and blocked voice-origin approval. It chose a derived memory over new personal records, using up to 30 delivered snapshots, and reused the bounded order SSE endpoint.

The assistant ran real local MCP and checkout tests on disposable PostgreSQL. Browser tests supplied controlled speech API events to exercise permission denial, transcription, read-aloud controls and manual approval. The order stream was real. The assistant inspected the mobile timeline and unavailable microphone fallback in Chromium. Production services and live speech hardware were outside this run. The mandatory M6 competition evidence remains outstanding, so group sharing was deferred.

## Phase 8.8 | Catalogue integrity

The owner required a global catalogue audit and shared search correction while preserving the supplied data. The assistant traced the false positives to frontend text concatenation, built a token-based menu search over the shared commerce service, added stable fictional aliases and chose images from matching menu rows. The assistant reviewed the photo contact sheet and ambiguous claims in original restaurant names. It verified the dataset files against the organizer ZIP, ran all family and city combinations, and tested the actual frontend, REST and MCP paths. The browser suite passed with three workers after an earlier run exposed a corrupted separator and timeouts under higher concurrency. No live provider or deployment was used.

## Structured Genie recommendations

The owner requested interactive recommendation cards, exact dish selection, grounded conversational responses and authenticated MCP verification. The assistant traced the duplicate text stream, introduced typed card actions, added the result fields to the event and used existing authenticated MCP calls for lookups, comparisons and additions. The assistant chose same-cuisine alternatives for the comparison buttons and a fresh dish summary for Ask Genie.

The assistant used disposable local PostgreSQL and an authenticated Chromium session to verify actual MCP traffic and the cart. No live provider test was run. No deployment or production data change occurred.

## Genie mascot art direction

The owner requested an original 3D brand character, seven distinct interactions, personalized greeting, fallback artwork and responsive verification. The assistant inspected the live character with Playwright, sculpted the connected silhouette with spline geometry, added lighting and animation, and captured the fallback directly from the rendered model. The assistant chose a once-per-tab welcome and a compact animated chat pose that stops after settling.

The assistant checked the interaction against real authenticated MCP results and simulated checkout on disposable PostgreSQL. It corrected mobile greeting placement, a wave that obscured the hand, and axe failures caused by entrance opacity and accessible names. The final desktop captures and automated browser tests passed. The screenshot gallery includes earlier mobile and reduced-motion captures. The final manual mobile recapture ended when the temporary server was unavailable and automatic approval review hit its usage limit.

## Phase 8.5 | Consumer storefront

### Owner direction

The owner requested an original mascot, local food photography, interactive recommendations, mobile ordering, real commerce and MCP integration, accessibility and visual verification. The scope stops before Phase 9. No release, billing or repository publication was requested.

### The assistant work

The assistant inspected the existing pages and dataset, captured the baseline using Playwright MCP, generated four food sheets and a transparent fallback character, and converted the food library to 48 WebP assets. See [image provenance](IMAGE_CREDITS.md). The assistant chose direct Three.js with lazy initialization, a static reduced-motion path, Fontsource fonts, reusable cards and a draft handoff. The browser sends exact dish identifiers to Genie. The existing MCP tools and server approval checks remain authoritative.

The assistant found and repaired contrast during animation, accessible link names, narrow mobile search controls, a missed nested Coastal variant and a correlated query that returned generic titles after a reload. A regression check exercises the title after a real saved conversation. The assistant ran formatting, lint, type checks, build, Vitest, Playwright and manual browser checks with a disposable local PostgreSQL instance. Live provider tests were disabled. No owner acceptance or external release is implied.

## 2026-12-26 IST · PostgreSQL TLS warning

- The owner reported the SSL mode warning surfaced by Next.js on Discover.
- The assistant checked the installed PostgreSQL driver behavior and shared an explicit full-verification mapping between the application and the maintenance commands. It verified authorized TLS and read-only queries on both Neon connections without editing credentials.

## 2026-12-26 IST · Phase 8 storefront and workspace

### Human instructions

- The owner asked for an original Indian food-tech storefront, ten connected user-facing screens, a responsive chat workspace, real cart and order behavior, and desktop and mobile inspection with Playwright MCP.

### AI assistance

- The assistant chose a warm off-white, burnt-orange and emerald visual system, coupled the new screens to the existing authenticated services, and kept Genie’s approval and commerce logic on the existing MCP path. It reused native modal focus handling and browser speech recognition.
- The assistant used built-in ImageGen for serving inspiration, optimized the output to [public/food/tandoori-table.webp](public/food/tandoori-table.webp), and kept vendor-specific ratings, prices, dishes and delivery estimates tied to catalogue results.
- ImageGen prompt

  > Create a highly realistic premium editorial food photograph for the hero of an original modern Indian food-ordering web site. Near-overhead 35-degree angle, a single enormous dark charcoal stoneware platter of paneer tikka grilled skewers, ruby red tandoori spices on paneer cubes, lemon wedges, pickled red onions, green chutney in a small stainless bowl, mint and coriander, subtle paprika on richly textured deep espresso tabletop. Dramatic soft window lighting from upper left, dark edges, natural shadows and film-like color, enough negative space in lower right for an interface overlay later. The food should be plentiful, tactile and appetizing, centered and clearly visible. Portrait orientation 4:5 or near square. Actual food photography look with fine authentic detail, no typography, no restaurant logos, no graphics, no decoration outside the food styling.

- The assistant verified browser flows with Playwright and axe and inspected the actual frontend at desktop and mobile widths with Playwright MCP. The local tests used disposable PostgreSQL and the existing seeded dataset.

## 2026-12-26 IST · Phase 7 conversational agent

### Human instructions

- The owner requested direct Gemini inference, OpenRouter free failover before any visible effect, a streaming chat backed by the actual MCP server, durable context and separate user authorization for checkout.

### AI assistance

- The assistant inspected the pinned SDKs, implemented server-side provider streaming and timing, connected Genie through official bearer-authenticated MCP, and added the browser conversation flow and Drizzle migration.
- The assistant limited model tool access to reads and rendered recommendations from eligible tool results. It stored leased conversation turns, a private tool journal and encrypted confirmation handles, and tested fresh approval for high-value orders.
- The assistant used mocked inference, a real loopback MCP transport, and a disposable PostgreSQL cluster for automated verification. Live inference was left opt-in and the configured Neon database was preserved.
- After the owner reported the generic chat error, The assistant reproduced the missing Phase 7 schema through read-only checks, applied the pending additive migration, and verified the required columns through both Neon connection paths.
- After the owner reported discovery failing, The assistant checked provider timing without reading chat messages, corrected the local Gemini model setting, and verified the model metadata without generating text or exposing credentials.

## 2026-12-26 IST · Local MCP setup

- The owner supplied terminal errors from local startup and token issuance.
- The assistant confirmed that the server directory and pending database migrations were separate blockers. It applied the pending migrations on the configured Neon database, verified the required tables via a read-only query, and updated the local startup instructions.

## 2026-12-25 IST · Phase 6 remote MCP

### Human instructions

- The owner requested the official stateless MCP transport, the eight competition tools, a real SDK smoke command and precise Inspector and The assistant setup steps.

### AI assistance

- The assistant inspected installed MCP SDK 1.32.3, hardened method authentication and request limits, and added readable summaries alongside the existing typed tool data.
- The assistant built the smoke command and reused it in the actual loopback HTTP integration test. It verified the compiled Next.js app on port 3000 against disposable PostgreSQL 18.7, including competition guardrails and cross-user isolation.
- The assistant verified the pinned Inspector's Node compatibility and UI labels, checked the installed Codex CLI flags, and documented both clients. The production build, 45 Vitest tests and four Chromium tests passed. Hosted deployment remains unverified.

## 2026-12-25 IST · Phase 5 checkout and simulator

### Human instructions

- The owner requested the secure checkout transaction, timed order simulator, status streaming with reconnect and polling fallback, and explicit coverage of the approval and cancellation boundaries.

### AI assistance

- The assistant extended the shared preview and placement path, used database time for approval expiry and order stages, and wired session-authenticated browser checkout and order tracking. It implemented bounded authenticated SSE with polling fallback.
- The assistant exercised two competing checkout connections on a disposable PostgreSQL 18.7 cluster and observed both blocked on the same cart. The Windows sandbox prevented the first startup. An approved local rerun passed, and the cluster shut down after testing.
- The assistant ran 45 Vitest tests and four Chromium tests against the production build. Browser coverage included separate high-value approvals, actual live status, forced polling fallback and cancellation. The configured Neon database and credential files were preserved.

## 2026-12-25 IST · Phase 4 commerce

### Human instructions

- The owner requested deterministic catalogue search, cart operations and totals, checkout revalidation, configurable Haversine ETA, and guardrail tests using the original malicious catalogue entries.

### AI assistance

- The assistant implemented the shared commerce services, session-authenticated REST routes, all eight bearer-authenticated MCP tools, and the cart-restrictions migration. It selected a 20 km/h default and parallel prep using the longest prep time.
- The assistant tested the original catalogue IDs, allergy and diet policy, exact budgets, ownership, approval expiry and replay, and competing placement. A real SDK run exposed that structured tool errors must also match the published output schema. The assistant added a typed error variant and verified the full HTTP flow.
- The assistant ran 38 Vitest tests, three Chromium smoke tests and the production build. It recorded coverage and kept the configured Neon database and credential files intact.

## 2026-12-25 IST · Phase 3 authentication

### Human instructions

- The owner requested secure web accounts, editable profiles, a public evaluation token endpoint compatible with MCP, and tests of authentication, isolation and revocation.

### AI assistance

- The assistant pinned the Argon2id library, checked its Windows and Linux package variants, and added browser forms, route-level authorization, cookie sessions, exact-origin CSRF checks and PostgreSQL-backed rate limits.
- The assistant implemented evaluation token issuance and an authenticated, stateless Streamable HTTP route using the official MCP SDK. It documented evaluation fallback coordinates and the unimplemented commerce tools.
- The assistant ran the migration and integration suite in isolated PostgreSQL. All 19 Vitest tests, two Chromium tests, lint, formatting, strict type checking and the production build passed. The live Neon database and local credential files were preserved.

## 2026-12-25 IST · Phase 2 database

### Human instructions

- The owner requested the complete Neon and Drizzle database architecture, the 18 named tables, seed and validation scripts, migrations, documentation and verification from the original dataset.
- The owner directed preservation of source data and IDs and requested accurate reporting if PostgreSQL credentials were unavailable.

### AI assistance

- The assistant matched the extracted files to the supplied archive and inspected dataset field shapes without incorporating catalogue descriptions or evaluation expectations into runtime behavior.
- The assistant added the schema, migrations and database invariants, transactional catalogue seeding, source and database validators, dedicated test connection handling and Vercel pool lifecycle integration. It used a development-only PGlite dependency for isolated PostgreSQL checks because no database URL was configured and the local Docker daemon was unavailable.
- The first database test found that the generated SQL added a foreign key before its referenced unique constraint. The assistant moved the unique constraint earlier and reran the migrations and tests. The final suite passed all 11 tests, including six database integration tests. Lint, formatting, strict type checking, production build and the Chromium smoke test also passed.
- Live Neon was unavailable during initial implementation. In a follow-up, the owner reported successful migration and seeding. The assistant independently ran the read-only catalogue validator against the configured Neon runtime URL and confirmed the expected counts, IDs, dish assignments and allergen coverage.

## 2026-12-25 IST · Phase 1 foundation

### Human instructions

- The owner authorized Phase 1 in the current workspace, requested the `twiggy-genie` npm name, specified the toolchain, directory structure, environment template and scripts, and requested compatibility verification, installation, lint, type checking and production build.
- The owner directed preservation of existing project files, the supplied dataset and any local credentials.

### AI assistance

- The assistant compared stable npm package engines and peer ranges, installed with strict peer checks and reproduced the lockfile via a clean offline install. It selected the newest compatible ESLint 9 patch for the installed Next.js lint plugins and applied a scoped esbuild override to resolve the dependency audit finding.
- The assistant built the App Router home page, Node.js liveness route, shared response and logging utilities, server-only environment and provider boundaries, lazy Postgres client, initial Drizzle schema and maintenance scripts. It added five unit tests and a Chromium smoke test.
- The assistant extracted and validated the supplied archive. A first import validation rejected spice level zero because the README specifies 1–5. Inspection found 430 zero values in the supplied JSON, so the validator and migration now preserve the observed 0–5 range. The updated local validation passed.
- The assistant corrected a Zod URL typing error, then reran strict type checking. It disabled Next.js auto-generated agent blocks after observing development startup append them to the repository instructions, and verified the original instructions were preserved on restart.
- The assistant verified lint, formatting, five unit tests, development startup and the production build with unreachable database URLs. It generated the SQL migration and ran catalogue validation without a database. No remote database, model inference or deployment result was measured.
- The assistant ran the Chromium smoke test against the production app. The sandbox run passed the assertion but stalled during server shutdown. An approved rerun outside the Windows sandbox finished with one passing test.

## 2026-12-25 IST · Planning

### Human instructions

- The owner defined the three-system architecture, mandatory stack, competition scope, no-paid-inference policy and release restrictions.
- The owner requested workspace and dataset inspection and five planning documents. Application implementation is deferred to the next prompt.

### AI assistance

- The assistant inventoried the starter files, read the repository instructions, playbook, ignore rules and dataset checker, and inspected the archive and its README. It used a per-command Git safe-directory setting to inspect this workspace after Git reported that the sandbox user and repository owner differ.
- The assistant matched the ZIP SHA-256 against the playbook and ran the existing checker against a temporary extraction. That check passed. It did not exercise application code or run a live evaluation.
- The assistant updated [AGENTS.md](AGENTS.md) and drafted `PROJECT_PLAN.md`, [REQUIREMENTS.md](REQUIREMENTS.md), `PROGRESS.md` and this log. It proposed the phase gates, prioritized the streaming ordering journey and used the dataset README's 25-case minimum with the playbook's target of all 40.
- Node 24.12.0, npm 11.19.1 and Git 2.45.2.windows.1 were observed. No application, hosting, billing, Git publication or database work occurred in this phase.

### Review status

The planning documents contain the owner's instructions and the assistant's proposed implementation details. No owner review, commit, deployment, provider compatibility result or evaluation score has been recorded.
