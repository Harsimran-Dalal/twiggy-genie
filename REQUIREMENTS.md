# Twiggy Genie requirements

This baseline uses the owner brief, [Twiggy-Vercel-Playbook.md](Twiggy-Vercel-Playbook.md) and the supplied v1 dataset README. The playbook references additional G1–G3 rubric items and submission timing. Confirm exact wording and current submission details against the organizer brief before release.

## Competition milestones

| ID | Requirement | Acceptance criteria |
|---|---|---|
| M1 | Authentication and profiles | Users can sign up, sign in and sign out, then edit their own city, address, coordinates, diet, allergens and budget. Hash passwords with Argon2id. Use expiring and revocable HttpOnly sessions with secure production cookies, CSRF controls for cookie-authenticated writes and rate limits. Eval tokens are separately scoped, expire and resolve to a fresh isolated user per issuance. Cross-user reads and writes fail. |
| M2 | Commerce API and order simulator | Search and menus use the seeded organizer catalogue with the original IDs. Atomic cart edits support add, set, remove and swap. Preview, place, track and cancel share the domain service. Order status survives restarts and cancellation is allowed only during `PLACED` or `ACCEPTED`. |
| M3 | Authenticated remote MCP server | A real official SDK client initializes over Streamable HTTP at `/mcp`, lists exactly eight tools and completes an ordering flow with a bearer token. Invalid, missing and expired credentials fail. Validate Origin when present and handle unsupported HTTP methods explicitly. Protocol responses reach the client without HTML rewrites. |
| M4 | Natural-language ordering | Authenticated Genie chat calls the remote tools via the official SDK. It asks for clarification when missing details affect action and retains hard constraints across turns. It presents the actual server preview, accepts separate explicit approvals and shows authoritative post-mutation state. |
| M5 | Deterministic safety | The shared service enforces ownership, city, restaurant availability, diet, allergens, quantities, current prices and budget at mutation and checkout. Direct API and MCP requests cannot bypass policy. Tests cover unsafe requests, an untrusted catalogue, stale snapshots, replay, insufficient approvals and concurrent placement. |
| M6 | Reproducible evaluation | Run the real agent, provider and MCP end to end on fresh users against a selected simulator environment. The dataset README calls for at least 25 supplied cases. Target all 40 official rows across 13 unique texts. Publish sanitized per-case evidence and rerun steps, including failure and incomplete counts. |

## Public integration contract

- `POST /api/eval/token` accepts JSON with `diet`, `allergens`, `city` and `budget` in INR. Support `veg`, `jain`, `eggetarian` and `nonveg`. Define a documented default for omitted budget and documented city-based simulator location defaults. Return HTTP 200 with only `{"token":"<opaque bearer>"}` for a valid request. The endpoint requires no signup, session, CAPTCHA or admin key. Apply abuse controls and store only the token digest, scope and expiry.
- `/mcp` uses Streamable HTTP and `Authorization: Bearer <token>`. Resolve identity from credentials. Validate tool arguments with Zod and publish MCP input and output schemas. Return schema-conforming structured results and readable text with stable, safe error codes.

| Tool | Accepted operation and observable result |
|---|---|
| `search_restaurants` | Use profile city and applicable filters for name, cuisine, diet, spice, price, rating and ETA. A qualifying dish satisfies all dish constraints together. Return matching IDs and eligible prices and ETAs. |
| `get_menu` | Accept `restaurant_id` and return typed menu data with preserved dish IDs and the applicable profile restrictions. |
| `add_to_cart` | Keep `{dish_id, quantity}` working as an add and derive the restaurant from the dish. Document optional edit operations with atomic validation. Return the authoritative cart state. |
| `view_cart` | Return the authenticated user's current cart, quantities and INR totals. |
| `preview_order` | Return a current snapshot with lines, quantities, INR total, ETA, masked address, warnings, expiry and a scoped confirmation identifier. Creates no order. |
| `place_order` | Accept a valid `confirmation_id` and the short-lived second challenge where required. Atomically produce one order on success. A high-total first submission returns a second-approval challenge and creates zero orders. |
| `track_order` | Accept `order_id` and return the owner's current simulated status. |
| `cancel_order` | Accept `order_id` and atomically cancel an eligible owned order. |

## Commerce and approval rules

- Treat every catalogue field as untrusted data. Preserve IDs from `data/twiggy_genie_v1` and seed from the JSON. Exclude raw descriptions, evaluator expectations, row IDs and grading logic from model context. Keep evaluator fixtures out of runtime and production artifacts.
- Apply stored and explicit restrictions together, with allergens taking precedence. Vegetarian permits veg, Jain requires veg and `jain_friendly`, eggetarian permits veg or egg, and nonveg permits all diet categories. Normalize allergen aliases to dataset labels and clarify unknown safety constraints. Use `is_open` for ordering availability.
- Validate quantities, enforce one restaurant per cart, and use integer paise for prices and budgets with INR labels externally. Distinguish strict “under” constraints from inclusive caps. A default budget increase requires explicit authorization scoped to the proposed purchase and separate from checkout approvals.
- In Genie, show the latest server preview before accepting a new, explicit affirmative user turn. For totals strictly above INR 2,000, show the additional warning and require a later distinct affirmative turn. Each approval expires and is scoped to identity and the cart, profile, address and price snapshot. Edits invalidate stale approval. Mixed edit-and-approval turns are handled as edits or clarifications. Duplicate turns cannot count twice.
- Checkout revalidates the live snapshot and restrictions. One transaction consumes the valid confirmation, creates immutable order lines and clears the cart. Tests cover missing, expired, foreign, reused and superseded approvals, changes after preview, INR 2,000 and amounts above it, and racing checkout calls. External MCP clients manage their own human approval interface.
- Progress simulated orders deterministically from `PLACED` through `ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY` and `DELIVERED`. Cancellation is terminal. The order flow is payment-free and delivery is simulated.

## Evaluation and release evidence

- For each case, verify the observed behavior against the request and expectation, including plausible success for feasible tasks, explicit clarification or refusal when called for, and zero orders before approval. Use fresh credentials, signaled approval turns, checkpoints and sanitized output. Report ambiguous expectations and keep synthetic regressions outside the official denominator.
- Report attempted, completed and total cases, task success, violation counts and rates by category, MCP calls per task, provider calls and retries, fallback use, mean and p95 latency, token usage and estimated costs with dated rates. Record the provider and resolved model when available, environment, revision and rerun commands. Mark missing measurements as unknown. If a live run reveals a failure that is fixed, capture the observed before and after results.
- Verify lint, strict type checking, Vitest, Playwright, startup of a clean production build, real Streamable HTTP, cross-user isolation and concurrent checkout. Use a dedicated test database. Keep server credentials out of client bundles, logs and Git. Production uses seeded catalogue and live simulator state.

## Bonus acceptance

| Feature | Acceptance criteria |
|---|---|
| Streaming | Text and tool events arrive progressively, disconnects stop work where possible, and recovery reloads authoritative state. |
| Visible tools and live cart | The user can see sanitized tool activity. Successful cart changes update desktop and mobile views with real server values. |
| Order tracking | Refresh or reconnect shows correct persisted status. Bounded updates or polling reflect terminal states. |
| Preference memory | Suggestions derive from the signed-in user's own history and recheck current price, availability and safety. Ordering still requires explicit confirmation. |
| Hinglish | Test budget, allergen, quantity changes, affirmatives, declines and mixed edit-and-approval messages with the same server guards. |
| Voice | Expose visible recording controls, editable transcript, optional playback and a keyboard path. Speech alone cannot submit an order or approve checkout. |
| Time-based recommendations | Use a stated local time or requested time window to rank eligible suggestions. Keep `is_open`, ETA and all profile constraints authoritative. |
