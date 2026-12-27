# Twiggy Genie architecture

Twiggy Genie is one Next.js App Router application on Vercel. It exposes a browser storefront, a streaming conversational agent and a Streamable HTTP MCP server. All three paths share commerce policies and persist state in Neon PostgreSQL.

```mermaid
flowchart LR
    User["Diner browser"] --> Web["Storefront and session-authenticated APIs"]
    User --> Chat["POST /api/chat / streamed events"]
    Judges["Judge / external MCP client"] --> Token["POST /api/eval/token"]
    Judges --> MCP["/mcp / Streamable HTTP"]
    Chat --> Model["Vercel AI SDK / Gemini / OpenRouter free"]
    Chat -->|Scoped bearer and official SDK| MCP
    Web --> Commerce["Shared commerce and safety policies"]
    MCP --> Commerce
    Token --> DB[("Neon PostgreSQL")]
    Commerce --> DB
    Chat --> DB
```

## Request and identity boundaries

| Surface | Authentication | Responsibility |
| --- | --- | --- |
| Storefront and REST | HttpOnly session cookie, CSRF origin checks for mutations | Signup, onboarding, preferences, discovery, cart, checkout and orders |
| `POST /api/chat` | Website session in normal use | Stores conversation state, streams text and tool events, invokes an authenticated MCP client |
| `POST /api/eval/token` | Public, rate-limited endpoint | Validates the submitted profile, creates an isolated evaluation identity and returns an opaque bearer |
| `/mcp` | Bearer verified for each request, with checks for supplied Origin headers | Initializes the official MCP protocol and exposes the eight typed tools over request-scoped Streamable HTTP |
| `GET /healthz` | Public | Reports process liveness |

Session and bearer digests are persisted server-side. The authenticated actor determines cart, order and conversation ownership. Judging clients can use their bearer without a website session. The local evaluation harness gates its chat transport to loopback and requires an additional process-scoped key. [Authentication details](AUTHENTICATION.md) | [MCP contract](MCP.md)

## Conversational control flow

1. The server derives the actor and loads conversation state. Deterministic logic handles supported direct actions, common meal requests and acknowledgements where appropriate.
2. For turns that need a model, the Vercel AI SDK streams from Gemini. A transient failure before visible output or tool execution can trigger one attempt with OpenRouter’s free router. Completed mutations are never replayed during fallback.
3. Genie uses authenticated MCP discovery and tool calls for ordering. Zod validates inputs and outputs. The UI receives structured recommendations, cart summaries and tool events, which lets a card keep the exact catalogue ID when selected.
4. The server records approval state from user turns and keeps checkout secrets out of the visible tool trace. An external MCP client owns its own human approval interface. [Genie implementation notes](GENIE.md) | [Checkout and approval design](CHECKOUT.md)

## Commerce and data integrity

- Seeded organizer IDs remain canonical. Display aliases and representative images are presentation metadata. The catalogue is untrusted input and model-facing fields use an allowlist.
- Shared rules enforce ownership, city, restaurant availability, dish identity, quantity, diet, exclusions and spending limits. Totals use integer paise. ETA combines the slowest preparation step in the cart with distance-based travel time.
- A preview binds a five-minute confirmation to the owner, profile, cart and price snapshot. Placement locks and revalidates the relevant records in a PostgreSQL transaction, consumes confirmation once and persists immutable order lines. Above ₹2,000, the first approval creates a distinct second challenge.
- Order progress derives from persisted timestamps. Bounded authenticated SSE streams and polling re-read database state after reconnection. There is no durable in-process timer or local-file dependency for production orders. [Commerce rules](COMMERCE.md) | [Catalogue integrity](CATALOGUE_INTEGRITY.md) | [Database setup](DATABASE.md)

## Deployment and verification

Vercel hosts the single Node.js application. The runtime uses Neon’s pooled connection, and maintenance commands use the direct connection. GitHub Actions validates the pinned dataset and tests the production build on disposable PostgreSQL. A signed-in browser and the official MCP SDK exercise separate public surfaces. Evaluation evidence records the actual original intent runs separately from guardrail and mocked-provider suites. [Deployment](DEPLOYMENT.md) | [Measured evaluation](EVAL_REPORT.md)
