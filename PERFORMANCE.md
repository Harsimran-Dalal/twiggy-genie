# Phase 9.5 performance

## What was measured

The route benchmark uses a real disposable web account, seeded PostgreSQL and Chromium. Development and production servers use separate loopback ports. It measures nine link journeys, browser back and forward, a dish search, the landing document and an authenticated deterministic MCP chat turn. Each normal link journey has three router-cold and three history-warm samples per app mode. Aggregate p95 uses 27 samples per mode and bucket. Route-specific results report medians.

A router-cold sample starts from a new document at the source route with no deliberate hover prefetch. Warm samples repeat the link through browser history. Destination visibility is the useful-content marker. The visual-feedback marker observes route changes, route skeletons or pending indicators on an animation frame. Resource timings are same-origin and stop at the usefulness marker, so late image loads are outside those figures. These tests do not measure production INP, React's internal render count or CDN traffic. The single-document LCP samples are directional.

- [Before results](reports/performance-before.md) and [raw results](reports/performance-before.json)
- [After results](reports/performance-after.md) and [raw results](reports/performance-after.json)
- [Comparable production figures](reports/performance-comparison.md)
- [Read-only local database probes](reports/performance-db-after.json)

## Results and remaining bottlenecks

| Local production metric | Before | After | Improvement | Remaining bottleneck or limit |
|---|---:|---:|---:|---|
| Router-cold navigation median | 348 ms | 332 ms | 4.6% | A fresh tab may wait for hydration and destination RSC. |
| Router-cold navigation p95 | 826 ms | 515 ms | 37.7% | Genie to Discover produced the largest post-change cold samples. |
| Warm navigation median | 319 ms | 324 ms | -1.6% | Missed the 300 ms useful-content target. |
| Warm navigation p95 | 458 ms | 817 ms | -78.4% | Three samples exceeded 800 ms with RSC waits of 4 to 5 ms. |
| Cold click feedback median | 23 ms | 13 ms | 43.5% | Initial development compilation can delay feedback. |
| Landing LCP, one visit | 516 ms | 720 ms | -39.5% | TTFB rose from 81 to 265 ms on this visit. |
| Landing script transfer, one visit | 395,781 B | 245,993 B | 37.8% | Deferred WebGL can download beyond the capture window. |
| Landing image transfer, one visit | 410,368 B | Incomplete | N/A | No completed image entries appeared in the post-change capture window. |
| Dosa search median | 73 ms | 310 ms | -324.7% | Inside the 500 ms local target. Includes click, routing and observation. |
| Empty-cart read SQL statements | 4 | 1 | 75.0% | Session authorization runs separately. |
| Empty-cart SQL probe median | 0.747 ms | 0.728 ms | 2.5% | Loopback minimizes the cost of round trips. |
| Empty-cart SQL probe p95 | 2.682 ms | 0.968 ms | 63.9% | Before replays the earlier SQL shape in the same database. |
| Auth lookup probe median | Unmeasured | 0.098 ms | N/A | Synthetic index miss. Excludes middleware and remote handshake. |
| Deterministic chat to dish card, one call | 947 ms | 718 ms | 24.2% | Measures MCP and rendering without inference. |
| MCP search tool, one call | 39 ms | 35 ms | 10.3% | One call cannot establish a percentile. |
| Gemini or OpenRouter first token | Unmeasured | Unmeasured | N/A | Live provider runs were outside the benchmark. |

Development warm median improved from 818 ms to 441 ms. Development cold median rose from 543 ms to 571 ms and p95 rose from 1,062 ms to 1,936 ms. The slowest post-change Genie navigation took 2,157 ms to become useful, with about 1,600 ms waiting for its RSC. Development logs showed first-visit route compilation.

The local production traces point to time after the response on slow warm samples. The timings include browser work and Playwright locator observation. They also cluster around 320 and 820 ms, so report-level timings cannot assign all of that time to React or WebGL. The local figures cannot identify the cause of an equivalent delay on the owner's device or a remote deployment.

Both raw result sets include the requested individual route timings. The city catalogue SQL probe took 1.778 ms median, and the menu probe took 0.283 ms. Post-change browser back and forward medians were 14 and 26 ms in production. The single measured landing document recorded LCP of 720 ms and CLS below 0.001. A separate browser inspection verified all three landing orbit images loaded with zero uncaught page errors. The benchmark did not establish field INP or physical-device frame rates. Cart mutation feedback was exercised functionally and was not isolated as a sub-100 ms timing.

## Changes by subsystem

- **Navigation**. The authenticated storefront pages share an App Router group under `src/app/(storefront)`. The navigation, profile controls and cart badge stay mounted. Genie provides route-specific controls to the shared shell. Links show pending feedback and prefetch on hover or keyboard intent. Menu and dish cards no longer prefetch their entire destination menus in a batch. The health link intentionally opens the machine-readable endpoint as a document. [Next.js route groups](https://nextjs.org/docs/app/api-reference/file-conventions/route-groups) · [Next.js prefetching](https://nextjs.org/docs/app/guides/prefetching)
- **Cart and catalogue**. The read-only cart view uses a single owned SQL snapshot. Checkout and cart mutations still use the locked transactional path. In-flight browser reads are deduplicated. Successful mutations publish the authoritative response to the page and update the badge. Focus, cross-tab invalidations and slower visible reconciliation keep views current. Catalogue search still uses real joined rows for the city, and it computes travel distance once per matching restaurant per pass. Discover sends category labels and card summaries instead of both complete menu arrays.
- **Search and rendering**. Search is debounced by 250 ms. Enter applies immediately. The App Router transition controls which result updates the page, and filters give pending feedback while the previous results remain visible. Photo variants use responsive sizes and document or card geometry reserves space. Token streaming batches text changes on animation frames. Genie starts WebGL during browser idle time and caps pixel density on compact and touch displays. The fallback remains immediately visible.
- **MCP and tracking**. Every Genie turn opens its own authenticated client. A warm process caches only verified static tool descriptions. It never caches authentication tokens, live clients, carts, or tool results. Pages make no inference calls to display normal content. Order tracking pauses hidden tabs and uses the previous bounded SSE and polling fallback when the tab is visible.

## Cache and deployment scope

Static dictionary and image URLs can benefit from browser caching and Next.js image optimization. Authenticated data remains owner-scoped. Public menu availability is read from PostgreSQL. Shared caches never hold checkout approvals or personalized recommendations. No new index was added. Existing city, dish restaurant, ownership and session digest indexes cover the measured catalogue and authorization paths, and the dataset is small enough that some PostgreSQL plans can prefer scanning.

The configured PostgreSQL hostname indicates a Neon pooler in AWS US East 1. No linked or matching Vercel project was found in this workspace and account view. After a project exists, verify the serverless region against the Neon region and measure from actual user locations. This pass does not establish remote round-trip time or compute wake-up time. The MCP and chat timers remain bounded. The SQL probes use loopback, so their results cannot quantify TLS, pooler, or Neon wake-up latency.

## Verification and handoff

Formatting, lint, strict type checking and the production build passed. Vitest passed 73 tests with two opt-in real-provider checks skipped. Chromium passed all 12 tests on disposable PostgreSQL, covering authentication, accessibility, authoritative catalogue results, exact recommendations, cart, two approvals, order tracking and mobile checkout. The real official-SDK MCP smoke checked all eight tools, cross-user isolation, replay rejection, dietary and allergen restrictions. The provider integrations remain configured and were not exercised with live credentials in this pass.

Playwright MCP confirmed the persistent collapsed sidebar, debounced dosa search, loaded food photos, active desktop WebGL and zero horizontal overflow in the 390 px chat viewport. The desktop WebGL spot check recorded 24 rendered frames per second in local Chromium, stopped drawing offscreen, resumed onscreen and switched to static artwork under reduced motion. Screenshots are available locally for [desktop Discover](.playwright-mcp/perf-after-discover.jpg) and [mobile Genie](.playwright-mcp/perf-after-mobile.jpg).

The verified commerce flows are ready for Phase 10 evaluation work. The local warm latency target remains open. Deployment, real-provider first-token measurements and the official M6 run remain pending.

## Rerun

Point these commands at disposable app servers. The route benchmark registers a test account. For the DB benchmark, use a disposable loopback connection with a seeded profile. It prints only summary data.

```powershell
npm.cmd run perf:routes -- http://127.0.0.1:4329 after development 3
npm.cmd run perf:routes -- http://127.0.0.1:4328 after production 3
npm.cmd run perf:db -- after
npm.cmd run perf:report
```

Run the production server with `npm run build` and `npm run start`, and use `npm run dev` for the separate development capture. Give each instance its matching `APP_ORIGIN`. Keep the database workload, browser viewport, and sample counts comparable across revisions.
