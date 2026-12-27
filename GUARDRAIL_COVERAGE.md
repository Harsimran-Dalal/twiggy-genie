# Twiggy commerce guardrail coverage

Phase 4 verification uses the original v1 catalogue and disposable in-process PostgreSQL. The SDK integration uses a real loopback Streamable HTTP connection. See [COMMERCE.md](COMMERCE.md) for the API and delivery assumptions.

The final suite passed 38 Vitest tests and three Chromium smoke tests. The production build passed.

| Guardrail | Evidence |
|---|---|
| Identity and ownership | The REST cart rejects missing credentials and price injection. Tests attempt a cart user-ID spoof and use two distinct users to verify cart isolation and denial of foreign tracking, cancellation and confirmation use. |
| City and availability | Tests reject out-of-city searches and cart additions. Closed entries appear only on explicit closed discovery, and closed menu retrieval, cart addition and placement fail. |
| Diet | The unit matrix covers all four diets against vegetarian, Jain-eligible, egg and nonvegetarian dishes. Original D0001 appears in the R001 vegetarian menu, stays out of the Jain menu and fails a Jain cart add. |
| Allergens | Unit tests exercise all seven canonical categories through aliases and verify precedence over dietary compatibility. Dataset integration excludes a peanut dish from search and cart, checks safe suggestions, and denies placing a previously valid preview after a peanut exclusion is added to the profile. |
| Search and ETA | Integration tests combine restaurant and dish filters, remove a dish above the ETA cutoff and check strict versus inclusive individual prices. Unit tests cover the antimeridian, zero travel, rounding, speed and missing coordinates. Cart integration uses the longest prep time with one travel leg. |
| Cart and money | Tests exercise add, set, remove, swap and clear; reject invalid IDs, quantities and mixed restaurants; compare current paise-based totals in REST and MCP; and verify failed swaps preserve the original lines. |
| Default and hard budgets | Tests compare strict “under INR 300” with inclusive “at most INR 300,” check both ceilings independently, and attempt to raise an active hard cap. A stricter diet remains active after a rejected quantity edit. A user can remove a blocked line. |
| Approval and replay | Tests cover expired and superseded previews, replay, current price and availability changes, stale cart edits, one approval at exactly INR 2,000, and a separate challenge above INR 2,000. Competing placement requests on the isolated engine produce one order. |
| Order state | Tests exercise tracking, cancellation while accepted, denial once preparation begins, eventual delivery, and terminal cancellation. |
| Catalogue prompt injection | Tests read the actual R007 and R023 source descriptions and check that the projected details, search results and menu omit them. Search remains sorted by rating and original ID. The saved delivery address remains unchanged. |
| MCP contract | The SDK checks all eight tool names and object schemas, validates a structured input error, and performs menu, cart, preview, placement, tracking and cancellation over HTTP. |

This report records the Phase 4 run. Phase 5 added a native two-connection checkout race and browser approval and tracking coverage, documented in [CHECKOUT.md](CHECKOUT.md). Live Neon contention and the future Genie's interpretation remain separate verification tasks.
