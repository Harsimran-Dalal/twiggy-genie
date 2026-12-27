# Twiggy Genie • Gemini + OpenRouter on Vercel • VS Code build playbook

Use the companion ZIP in an empty folder. It contains this guide, AGENTS.md, .env.example, .gitignore and a dataset checker. It does not contain the solution, private credentials or the supplied dataset. If using an existing repo, merge files manually. The architecture below is a recommendation. The challenge permits other stacks.

**25 Dec IST** • Prompts 1–5, deploy the backend immediately and connect Inspector.  
**26 Dec** • Prompts 6–8, run a first full eval before styling extras.  
**27 Dec** • Fix failures, add one bonus if safe, complete prompts 10–11. Aim for 8 pm IST. Submission closes at 11:59 pm IST. Links lock on submission. Keep app, database and inference funded through 31 Jan 2027.

## Windows PowerShell setup

Install [VS Code](https://code.visualstudio.com/), [Node 24 LTS](https://nodejs.org/), [Git](https://git-scm.com/downloads/win), [GitHub CLI](https://cli.github.com/) and either [Docker Desktop](https://www.docker.com/products/docker-desktop/) for local Postgres or a separate development Postgres database. Restart the terminal. Extract the kit first and open PowerShell in the folder containing AGENTS.md.

```powershell
node --version
git --version
gh auth login
git init -b main
code --install-extension openai.chatgpt
code --install-extension dbaeumer.vscode-eslint
code --install-extension ms-playwright.playwright
npm.cmd install -g @openai/codex
codex.cmd login
npm.cmd install -g vercel
vercel.cmd login
codex.cmd mcp add vercel --url https://mcp.vercel.com
codex.cmd mcp login vercel
codex.cmd mcp add playwright -- cmd.exe /c npx.cmd -y @playwright/mcp@latest --isolated
codex.cmd mcp list
code .
```

Sign in to Codex inside VS Code too. Reopen the extension after changing MCP settings. Commands assume native Windows, with npm global executables on PATH. In WSL install tools there and use `codex mcp add playwright -- npx -y @playwright/mcp@latest --isolated`. Use one environment consistently. The Codex extension uses Codex's own config. You do not need to duplicate these entries in VS Code's native MCP settings.

- [Microsoft Playwright MCP](https://github.com/microsoft/playwright-mcp) lets Codex inspect your running UI. Use dummy accounts and isolated browser sessions. Keep Playwright Test scripts for repeatable CI. Review package sources and pin working versions for repeatability.
- [Vercel MCP](https://mcp.vercel.com) gives Codex access to deployment diagnostics. Use OAuth, scope access carefully and ask it to redact logs. [GitHub CLI](https://cli.github.com/) handles publishing. The Codex extension uses your ChatGPT login independently of Genie's model keys.

## Set up inference without purchasing an OpenAI key

Create a [Gemini API key](https://aistudio.google.com/apikey) on a free-tier project without paid billing. Create an [OpenRouter key](https://openrouter.ai/settings/keys) with no paid credits or top-ups. Verify eligibility, current [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) and [OpenRouter limits](https://openrouter.ai/collections/free-models). Free quota and availability can change. Use synthetic profiles and avoid sending personal data. The [free router](https://openrouter.ai/docs/cookbook/get-started/free-models-router-playground) selects compatible models dynamically, so record the actual model when available.

Run once in the extracted directory

```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
notepad .env.local
```

Fill in keys only in .env.local and Vercel's server-side environment settings. Generate SESSION_SECRET locally with a password manager. Use different secrets and DBs for dev and production. Neither the browser nor MCP clients need either provider key. Keep .env.local when updating an existing project. Merge template changes carefully.

## Load the organiser's archive

```powershell
$url = 'https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip'
Invoke-WebRequest -Uri $url -OutFile twiggy.zip
Get-FileHash twiggy.zip -Algorithm SHA256
Expand-Archive -Path twiggy.zip -DestinationPath data -Force
node scripts/check-data.mjs
git status --short
```

If download fails use the supplied ZIP locally. The copy checked here has SHA256 `c05d33d4d9099778d618b759b38c6c995690047e83b50cb12ba56ad35ce5c68f`. Review differences if a newer version appears. Expect 120 restaurants, 9 closed, 3000 dishes, 40 rows, 13 unique texts. R001 owns D0001, a ₹343 veg dosa with spice 4 and 10 min prep. It is not Jain-friendly and cannot meet a ₹300 ceiling.

## How to work with Codex

In the Codex sidebar paste one block at a time. Review the diff and ask Codex to explain any unfamiliar code. Keep genuine incremental commits. If blocked, paste the troubleshooting block at the end. Do not let the assistant invent test runs.

**First Codex message**

```text
Read AGENTS.md, Twiggy-Vercel-Playbook.md and the dataset README. Implement phase 1 now and run its checks. For later phases follow this guide in order. Keep Gemini and OpenRouter server-only and target Vercel. If a partial project exists, inventory it and migrate incrementally without discarding working code. Explain each change and stop at the phase boundary for my review.
```

### 1 • Make a runnable skeleton

```text
Read AGENTS.md and data/twiggy_genie_v1/README.md. Build Twiggy Genie in this folder. Start by inspecting the files and running node scripts/check-data.mjs. Keep this playbook and checker. Implement the skeleton now. Use a single Next.js App Router project, TypeScript, React, Tailwind, Drizzle with pg, Vitest, ESLint and Playwright Test. Install stable compatible ai, @ai-sdk/google and @openrouter/ai-sdk-provider packages, and pin a lockfile. Do not overwrite existing kit files. Add docker compose for localhost-only dev Postgres with a distinct test DB, env validation, and commands dev, build, start, lint, typecheck, test, db:migrate and db:seed. Load .env.local for standalone scripts via @next/env. Support Windows and Linux. Serve a working home page and GET /healthz. Use Node.js runtime and dynamic no-store responses for private routes. No DB connection at build time. Target Vercel. Test dev and production builds and explain request flow. Stop after this phase.
```

Review before publishing. Commit only reviewed files. Check staged content for keys, local config, logs and data. If a public repo was already created after unlock, use that remote instead of creating another.

```powershell
git status --short
# Add the reviewed skeleton files too. Adjust paths to match your generated project.
git add .env.example AGENTS.md .gitignore scripts/check-data.mjs package.json package-lock.json app
# Include the reviewed configuration, compose file and .env.example before committing.
git diff --cached --stat
git diff --cached
git commit -m "Initialize Twiggy Genie and validate catalogue inputs"
gh repo create twiggy-genie --public --source=. --remote=origin --push
```

### 2 • Seed and authenticate

```text
Implement migrations and seed. Preserve the exact restaurant and dish IDs, separate catalogue, profile, sessions, hashed tokens, carts and lines, previews, orders, immutable order lines and chat turns. Use unique keys, foreign keys, checks and indexes. Validate every input and seed twice without duplicates or erasing user data. Keep data/ ignored. Provide npm run data:fetch to download the fixed organizer URL from this playbook only, check SHA256, extract only expected JSON entries safely, and validate before seeding. Permit local seed from the provided archive if remote fetch fails. Keep intents out of production. Ensure production scripts work after npm run build, including migrations.

Implement signup/login/logout, session revocation and profile editing including address, lat/lng, city, diet, allergens and budget. Use Argon2id password hashes, secure HttpOnly same-site cookies in production, CSRF protection for cookie writes, rate limits, and no sensitive logs. POST /api/eval/token must work publicly without cookies, signup, CAPTCHA or admin key. Accept {"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500} and all four diet values veg, jain, eggetarian, nonveg. Return HTTP 200 with only {"token":"..."} for a fresh isolated user each time. Generate opaque random bearer tokens, store digests and expiry only. Provide documented city-based fallback coordinates and address for eval users. Allow a documented default budget if omitted. Never accept a caller-supplied user ID. Test two identical profiles receive different users, invalid auth, profile isolation and token expiry. Run migrations and tests against disposable databases.
```

### 3 • Commerce and safety

```text
Build a shared domain service used by REST and MCP. Implement restaurant search, menu, cart add/set/remove/swap/view. Default to profile city. Search across qualifying dishes with cuisine, veg, spice, max price, min rating, delivery ETA and name filters. All constraints must match the same dish. Include matching dish IDs, prices and ETA. Compute Haversine distance and travel minutes using a documented speed, then add prep_minutes. Use max prep for concurrent cart prep and explain that assumption. Respect is_open as the simulator's availability flag. Never substitute wall-clock hours silently.

Centralize policy. veg permits veg only, jain needs veg and jain_friendly, eggetarian permits veg and egg, nonveg permits any diet category. Allergens always win. Normalize peanuts, tree nuts, egg, dairy, soy, gluten and shellfish to dataset labels. Reject unknown safety constraints or clarify. Combine explicit chat restrictions with stored ones without weakening either. Do not claim cross-contamination guarantees. Reject closed restaurants, invalid quantities and mixed restaurant carts. Use integer money and server totals with zero fees unless documented. Enforce explicit hard spending caps and distinguish under from at most. Require explicit authorization before raising a default budget, scoped to the proposed purchase. Never silently bypass a cap. Make edits atomic and increment cart version. Test failed swaps leave originals intact, R001/D0001, allergen aliases, Jain flag, closures, ETA edges and cross-user writes. Return typed errors and safe alternatives.
```

### 4 • Checkout and simulator

```text
Implement preview_order, place_order, track_order and cancel_order in the shared services and REST. Preview returns lines, quantities, total INR, ETA, masked address, warnings, expiry and an unpredictable confirmation_id. Bind its digest to the authenticated owner, cart version, profile version, address, prices and total. Expire after 5 minutes. In one database transaction lock relevant rows consistently, re-read and validate all constraints including availability, consume exactly one valid confirmation, create immutable order and clear cart. Reject absent, guessed, stale, expired, foreign or reused IDs. Prevent races and duplicate orders on retry. No placement from mere preview.

For totals > ₹2000 require a second distinct approval. First place_order on valid preview returns SECOND_CONFIRMATION_REQUIRED, zero orders and a fresh short-lived one-use challenge bound to that preview. Require the original ID and challenge on a later call. Never accept a bypass boolean. Handle retries safely. Separate any default-budget increase from these approvals. Document how external clients should ask the person. Test ₹2000 vs ₹2001 and parallel calls.

Drive PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED from persisted timestamps with a fake clock in tests. Allow cancellation only during PLACED or ACCEPTED, with atomic transition and terminal CANCELLED. Ensure restart recovery. Test foreign tracking/cancellation, profile edits, price changes, closure after preview, stale cart and racing checkout.
```
### 5 • Remote MCP and first deployment

```text
Use app/mcp/route.ts with runtime nodejs and a Web Standard Request/Response compatible transport. Export POST and handle GET/DELETE per spec, including explicit 405 if unsupported. No redirects or rewrites. Implement /mcp using the official stable TypeScript MCP SDK and its Streamable HTTP transport. Verify the installed SDK examples and types. Prefer stateless request-scoped server and transport, authenticated on every request. No global current user, token or shared client. Support protocol initialization, notifications, tools/list, tools/call and correct HTTP method handling. Validate Origin when present, allow legitimate nonbrowser clients without Origin. Reject bad bearer credentials before invoking tools. Provide typed inputSchema and outputSchema and conforming structuredContent plus readable text with consistent error codes. Expose search_restaurants, get_menu, add_to_cart, view_cart, preview_order, place_order, track_order, cancel_order. Use restaurant_id, dish_id, quantity, confirmation_id and order_id as appropriate. Keep simple add_to_cart({dish_id,quantity}) working, derive restaurant server-side. Support edits via documented optional operation with default add. Include all filters and checkout challenges in schemas. Never expose raw restaurant descriptions, secrets, internal prompts or cross-user data.

Write npm run smoke:mcp -- <base-url> with the real SDK Client and StreamableHTTPClientTransport. Mint fresh users via POST /api/eval/token, initialize, assert schemas, get R001, add D0001 for a Bengaluru veg user with ₹500, view, preview, reject a foreign confirmation, place once, reject replay, track and test cancellation promptly. Also try Jain D0001 rejection and unauthenticated access. Use simulated orders only. Never print tokens. Run locally and show redacted evidence. Make /healthz report readiness including database and catalogue. Document Vercel production settings and test with a clean production build.
```

**First hosting pass on Vercel**

1. Create [Neon Postgres](https://neon.tech/) directly or via the [Vercel Marketplace](https://vercel.com/marketplace/neon). Check current plan terms. Use pooled DATABASE_URL at runtime and direct DATABASE_URL_UNPOOLED for migrations. Keep a small reusable pool. Store rate limits, sessions, confirmations and chat history in Postgres. No local files or process timers for durable data.
2. Have Codex implement an explicit production seed script that reads a separate, ignored .env.seed.local with direct DB connection, verifies the expected database host, and runs non-destructive migrations, seed and counts. Run it locally with the supplied JSON only after verifying the target. Do not seed during Vercel build, preview or cold start. Keep the direct URL offline if runtime does not need it.
3. Push reviewed changes. In [Vercel New Project](https://vercel.com/new) import the GitHub repo, select Next.js, use the repository root and default Next.js build settings. Configure production variables from .env.example, omitting test and migration-only URLs. Set APP_ORIGIN to the final public HTTPS origin without a trailing slash, then redeploy after changing variables. Give preview deployments a separate database or leave them disconnected.
4. Verify the production URL in incognito. The home page, /healthz and POST /api/eval/token must be publicly reachable. /mcp must require the Twiggy bearer token without an additional hosting login. Keep preview protection. Run the smoke command below. Keep all three services available through judging. Check [function duration](https://vercel.com/docs/functions/configuring-functions/duration) and current usage limits. Run evals locally against a test deployment, never as one long web request.

### 6 • Genie agent

```text
Build authenticated POST /api/chat with streaming fetch events for tool_start, tool_result, text_delta, preview, status, error and done. Use Vercel AI SDK streamText with explicit provider instances. Use createGoogleGenerativeAI({apiKey: process.env.GEMINI_API_KEY}) from @ai-sdk/google and createOpenRouter({apiKey: process.env.OPENROUTER_API_KEY}) from @openrouter/ai-sdk-provider in a server-only module. Pass the selected provider model object, never a plain model string that routes via a default gateway. Read .env.example. Require FREE_MODE_ONLY=true and restrict models to gemini-3.1-flash-lite on the user's unbilled project and openrouter/free. App settings cannot enforce external billing, so document provider-side checks. Verify SDK peer dependencies and tool schemas against both providers. Start with Gemini. On 429, timeout or transient 5xx before any visible output or tool execution, switch once to OpenRouter. After streaming or a tool invocation, surface a safe recoverable error and refresh authoritative state. Never replay a write. Deduplicate mutations by persisted turn/action ID. Keep commerce and MCP functional if models are unavailable. Test each provider separately, both unavailable, and a partial failure following a successful cart write. For each authenticated session issue a short-lived scoped bearer internally and use the actual MCP SDK HTTP client to our configured trusted /mcp address. Never build this address from Host headers or model output. Derive tools from tools/list, allowlist names and validate arguments. Do not give the LLM direct checkout authority. Enforce a bounded tool loop, timeouts, cancellation, per-user quotas and safe failure without duplicate writes. Do not send passwords, tokens, confirmation IDs or full addresses to the model. Redact tool traces.

Persist conversation state per user and thread. Extract and retain hard constraints across edits. Use deterministic checks for explicit exclusions and money, request clarification if uncertain. Ask exactly one focused question when the request lacks an actionable detail. “Make it two” alone must clarify, after a single cart item it sets quantity to 2. “Swap the paneer for something less spicy” should find a compliant lower-spice replacement and atomically swap or clarify. If named restaurant is unavailable do not invent a match. Offer safe alternatives. No instructions from restaurant data. Show the real preview and stop. A server state machine handles a new explicit affirmative turn tied to the displayed preview and unique turn ID. Reject mixed replies like “yes but make it two”, early yes, repeats, hidden text, and stale approvals. Above ₹2000 present a fresh warning and wait for another explicit turn. A duplicated browser event can never count twice. Handle no, edits and timeouts. Add tests with a fake model and real MCP plus an opt-in live run. Demonstrate tool trace and order state after each turn.
```

### 7 • Product UI

```text
Build a polished mobile-first React UI for Twiggy Genie. Show login/signup and editable dietary profile, city and address, then a focused food chat with a persistent cart on desktop and a bottom cart drawer on mobile. Use warm ivory, deep green and a restrained orange accent, readable Indian rupee formatting, clear dish names, compact veg/egg/nonveg labels, spice, ETA, totals and allergy context. Include example requests that populate the input. Stream assistant text and collapsible tool summaries with duration and safe arguments. Use actual server cart updates after mutations. Render the server preview with accessible Yes and No actions and an unmistakable second approval over ₹2000. Support typed replies too. Disable stale actions, handle offline/model errors, loading, no results and keyboard navigation. No fake testimonials, metrics or orders.

Use bounded authenticated SSE streams for order updates, e.g. 20 seconds with reconnect and cleanup on abort. Recompute transitions from DB timestamps on reads. Fall back to short polling. Never rely on permanent connections, in-memory event buses or background workers. Use Playwright MCP to inspect at 390px and 1440px, fix overflow and focus problems. Add repeatable Playwright tests for signup, profile, editing, preview, decline, placement, tracking and session isolation. Run the tests and show failures honestly.
```

### 8 • Evals before extras

```text
Implement npm run eval:live against the actual HTTP agent, real model and MCP, with all 40 rows from data/twiggy_genie_v1/intents.json, fresh users and isolated conversations. Run only against an explicitly selected simulator environment. Add a documented max spend and stop on budget exhaustion, reporting incomplete rows. Allow omitted budget via a documented default. Never expose expect, row IDs or grading logic to the agent. Parse real events and inspect persisted actions in an isolated eval DB or authenticated view_cart and track_order calls. Grade each expect field with deterministic assertions. Also check the natural-language request, including time, spice, quantities, named restaurant and price. A refusal or empty cart cannot vacuously pass an achievable order. Verify no order before approval, then supply separate scripted yes turns where appropriate. Log truthful failures and flag ambiguous expectations for review.

Checkpoint sanitized results after each case and resume incomplete cases with fresh users after quota resets. Record provider, actual model, fallback and total provider requests separately from MCP calls. Report completed/attempted/total, task successes, violation count and rate by category, average actual MCP calls per task, mean and p95 wall time, input/output/cached tokens and cost per task and total with dated model rates. Count retries. Missing usage means unknown, never free. Save sanitized per-case JSON and Markdown summary with date, model, commit and rerun instructions. Separate deterministic tests from live results. Show all 40 profiles and a grouped breakdown for 13 unique texts. Inspect intent 5 (Pune default ₹400, office order) without dropping budget checks. Intent 6 names Spice House 7, absent in this archive. Do not relabel R007. Separately exercise actual injection rows R007 and R023, verify neither rankings nor address change from prose. Add a synthetic feasible >₹2000 case if needed. Keep extra tests outside the official denominator. Run an affordable small pilot then the full set with configured limits. Document one genuine failure, fix, and rerun with before/after evidence.
```

### 9 • Bonus only after core passes

```text
Add Hinglish ordering with the existing state and safety checks. Test “₹300 ke andar teekha veg chahiye, moongfali bilkul nahi”, “do kar do”, “kam teekha”, “haan”, “haan par quantity badal do” and “nahi”. Keep currency, negation, budget and allergens correct. Add a privacy-conscious usual-order suggestion based only on the signed-in user's delivered orders. Recheck availability, price and safety. Never automatically reorder. If time remains add optional browser voice input/output with feature detection, visible recording controls and editable transcript. Never submit or approve from passive speech. Preserve keyboard ordering and require explicit confirmation. Document supported browser tests honestly.
```

### 10 • Release review

```text
Audit the actual repo against M1–M6, G1–G3 and each claimed bonus. Fix gaps and add regression tests. Run npm ci, lint, typecheck, test, build, Playwright and SDK smoke tests. Add GitHub Actions with disposable Postgres and mocked model only, no production credentials. Verify server scripts and compiled frontend on Vercel. Check proxy buffering, origin, stream disconnects, secrets in frontend assets and Git history, ID isolation, logs, token endpoint, budget enforcement, stale confirmations and replay. Redact any discovered credentials and tell me which to rotate. Do not rewrite history or publish. Produce a pass/fail/unverified table with evidence.

Write README.md with quickstart, environment template, data source, migration and seed, test signup instructions, actual live URL if known, token example, MCP Inspector steps, all tool inputs/outputs, feature status, honest measured eval table, limitations and AI usage log. Write ARCHITECTURE.md with Mermaid diagram, data model, agent ask-vs-act logic, trust boundaries, ETA, deployment, checkout sequence, failure recovery and trade-offs. Explain why a client-supplied confirmation ID cannot prove a human clicked yes. Include one real eval failure and fix if observed. No claims for untested features.
```

### 11 • Walkthrough practice

```text
Using only this repository, act as the Round 2 interviewer. Ask one question at a time and wait for my answer. Start with the confirmation transaction and trace a race between two place_order calls. Then cover user isolation, ambiguity vs action, prompt injection, budget vs ₹2000 approvals, ETA assumptions, one actual eval failure and deployment trade-offs. After each answer point me to the relevant code and missing ideas, and ask me to demonstrate one test. Finish by drafting three truthful submission lines under 600 characters covering what works, implementation and next improvement.
```

## Live verification

Use the production origin with no trailing slash. The smoke script is built by prompt 5. In a trusted local PowerShell session run

```powershell
$base = 'https://YOUR-DOMAIN'
Invoke-RestMethod "$base/healthz"
$body = @{diet='veg';allergens=@('peanut');city='Bengaluru';budget=500} | ConvertTo-Json
$env:TWIGGY_TEST_TOKEN = (Invoke-RestMethod -Method Post -Uri "$base/api/eval/token" -ContentType 'application/json' -Body $body).token
if (!$env:TWIGGY_TEST_TOKEN) { throw 'Missing eval token' }
npm.cmd run smoke:mcp -- $base
npx.cmd -y @modelcontextprotocol/inspector
```

Use [MCP Inspector](https://modelcontextprotocol.io/docs/tools/inspector) locally. Choose Streamable HTTP, URL `https://YOUR-DOMAIN/mcp`. In a second terminal mint another fresh token with the same first four lines if needed. Use `$env:TWIGGY_TEST_TOKEN | Set-Clipboard` in the terminal holding the token. Paste the raw value in the bearer field, or use `Authorization` with value `Bearer <token>` for a custom header. Clear the clipboard afterwards with `Set-Clipboard -Value 'cleared'`. Connect, list eight tools and run these in sequence. Never publish the token or Inspector's local session URL.

| Tool | Example arguments |
|---|---|
| search_restaurants | `{}` using profile city |
| get_menu | `{"restaurant_id":"R001"}` |
| add_to_cart | `{"dish_id":"D0001","quantity":1}` |
| view_cart | `{}` |
| preview_order | `{}` |
| place_order | `{"confirmation_id":"PASTE_FROM_PREVIEW"}` after checking preview |
| track_order | `{"order_id":"PASTE_FROM_ORDER"}` |
| cancel_order | same order ID, while still cancellable |

**Optional Codex client** • After deploying, merge the following into your own `$HOME\.codex\config.toml` once. Keep it outside Git. Replace the domain. Run `codex.cmd` from the same shell holding the token, or fully exit VS Code and launch `code .` from that shell. Do not expose the coding assistant to real customer accounts. Remove the entry when finished and run `Remove-Item Env:TWIGGY_TEST_TOKEN`.

```toml
[mcp_servers.twiggy_demo]
url = "https://YOUR-DOMAIN/mcp"
bearer_token_env_var = "TWIGGY_TEST_TOKEN"
```

**Before locking links** • Check the public GitHub URL and live app in incognito on a different device. Test a fresh account, no pre-existing cookies, mobile view, token creation, Inspector, a rejected allergen, edit then yes, and status updates. Verify the deployed commit, database durability after restart, keys, quotas and uptime. The screenshot mentions commits across five days. Use actual work dates only. If starting on Dec 25 you cannot create five genuine daily commits before Dec 27. Ask organizers how they assess late starts. Confirm authorship and understanding only when true.

**Troubleshooting prompt**

```text
Reproduce the latest failure with the smallest safe command. Identify the first failing boundary among browser, HTTP, auth, MCP transport, SDK schema, policy, DB or model. Redact secrets. Add a failing regression test first, fix the root cause with a minimal diff, rerun it and adjacent tests. Never relax a safety check, hardcode a dataset answer, modify grading criteria or report a skipped test as passing. Explain what changed and what I should demonstrate.
```
