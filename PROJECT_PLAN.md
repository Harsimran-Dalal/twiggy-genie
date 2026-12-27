# Twiggy Genie project plan

Twiggy Genie is a simulated food ordering platform for India AI Open Round 2. A signed-in user can order through Genie on the web. A third-party assistant can use the remote MCP endpoint with a Twiggy bearer token. Both paths use the same commerce rules and persisted catalogue, cart and orders.

## Architecture

```mermaid
flowchart TD
    Browser["Genie web app"] -->|"Session cookie"| Chat["Genie chat and approval routes"]
    Browser -->|"Session cookie"| REST["Twiggy Commerce API"]
    Chat -->|"Vercel AI SDK"| Providers["Direct Gemini, then OpenRouter free"]
    Chat -->|"Official MCP client and scoped bearer"| MCP["Streamable HTTP /mcp"]
    External["Third-party MCP client"] -->|"Twiggy bearer"| MCP
    Evaluator["Evaluation runner"] -->|"Mint isolated profile"| Token["POST /api/eval/token"]
    Token --> DB["Neon PostgreSQL"]
    REST --> Commerce["Shared commerce services and policy"]
    MCP --> Commerce
    Commerce -->|"Drizzle transactions"| DB
```

| System | Planned responsibilities |
|---|---|
| Twiggy Commerce API | Node.js Next.js route handlers validate with Zod, resolve the authenticated user and call shared services. Persist catalogue, profiles, sessions, token digests, versioned carts, previews, approvals and immutable order lines through Drizzle. Use one transaction for checkout and persist timestamps for simulator transitions. |
| Remote Twiggy MCP server | The official stable TypeScript SDK provides Streamable HTTP at `/mcp`. Authenticate each request and scope tool execution to the bearer identity. Expose eight tools with typed inputs, outputs and consistent domain errors. |
| Genie AI web app | Next.js App Router, React, strict TypeScript, Tailwind CSS, shadcn/ui, Lucide React and Motion for React. Server-side chat calls tools over real MCP HTTP. Show streamed responses, sanitized tool activity, authoritative cart, preview and simulator status. Keep checkout approval in server state keyed to explicit user turns. |
| Runtime and verification | Node 24 and npm lockfile. One Vercel Next.js project and Neon PostgreSQL for deployed durability. Use isolated development and test databases. Use Vitest and Playwright for repeatable verification and an SDK client for protocol smoke tests. |

## Decisions to explain in the interview

- REST and MCP share ownership checks and domain rules. Genie uses the same HTTP tool contract as independent assistants, so its checkout exercises the deployed integration.
- The LLM interprets intent and selects allowed tools. The server calculates prices in paise, validates policy, stores the preview and owns the approval state. Concurrent checkout attempts serialize through database transactions and can produce at most one order per confirmation.
- Genie records human approval in a new turn scoped to a displayed preview. External MCP clients own their human interface. Twiggy can validate a confirmation identifier, scope and freshness. It cannot prove that an external assistant showed the preview or received a human response.
- The Vercel AI SDK calls Gemini directly and can switch once to OpenRouter's free router on an eligible transient error before any visible output or tool execution. After either condition, report the error and reload authoritative state. Persist action identifiers so retries, dropped streams and repeated requests cannot duplicate mutations.
- Estimate delivery from catalogue prep time plus geodesic travel time with a documented simulator speed. Use the longest prep for a cart prepared concurrently. Derive order status from persisted timestamps so polling and reconnects agree across Vercel instances.

## Implementation phases

| Phase | Scope | Exit gate |
|---|---|---|
| 0. Planning | Inspect repository and ZIP. Define scope, boundaries and verification. | Review the five planning documents and dataset check in [PROGRESS.md](PROGRESS.md). |
| 1. Foundation | Scaffold Next.js, tooling, a placeholder environment template, server env validation, health endpoint and documented Windows commands. Verify stable package compatibility and commit the npm lockfile with the implementation. | Clean install, lint, strict type check, Vitest and production build pass. The compiled app starts. No database calls occur during build. |
| 2. Data and identity | Extract and validate organizer JSON, add migrations and idempotent seed, then build web auth, editable profiles and public evaluation token minting. | Seed twice in an isolated database with matching counts and IDs. Verify auth, expiry, revocation, independent token identities and isolation. |
| 3. Commerce and safety | Shared search, menu, cart, deterministic policy, preview, transactional checkout and order simulation. | Verify guardrail failures, cart edit atomicity, preview invalidation, the strict INR 2,000 threshold, concurrent checkout and cancellation transitions. |
| 4. Remote MCP | Authenticated Streamable HTTP, eight tool schemas and real SDK smoke script. | Run initialization, listing and calls over HTTP against a production build using a dedicated database. Verify bearer rejection, cross-user denial and replay handling. |
| 5. Genie and UI | Server-side streaming and scoped MCP calls, ambiguity handling, server-managed approval, responsive chat and live cart. Add tracking updates. | Playwright verifies the critical user journey and accessibility. Integration tests cover provider fallback, partial failures, replay protection and the two-turn approval sequence for high totals. |
| 6. Evaluation | Build a deterministic grader around the live web agent, real providers and MCP. Run a bounded pilot, then the complete supplied set when the environment and quotas permit. | Report at least 25 completed official cases for the dataset M6 minimum. Target all 40 and report reasons for incomplete cases. Preserve sanitized results and reproduction instructions. |
| 7. Release | Audit M1–M6 and claimed bonuses, assemble operating and interview docs, smoke test public endpoints after an owner-authorized Vercel deployment. | Record pass, fail or unverified for each criterion, with actual evidence. Verify the deployed revision, secret handling, readiness, public token minting and MCP from a fresh client. |

Prioritize streaming, tool visibility, live cart and order tracking with the core flow. Add Hinglish, preference memory, time-based recommendations and optional voice only after the core gates pass. Review [PROGRESS.md](PROGRESS.md) for prerequisites and owner approvals.
