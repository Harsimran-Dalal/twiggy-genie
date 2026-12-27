# Local production comparison

Positive percentages mean lower measured values. Measurements are local. A blank landing image transfer value means the sample recorded no completed image requests before the cutoff.

| Metric | Before | After | Improvement |
|---|---:|---:|---:|
| Navigation median (uncached router), ms | 348 | 332 | 4.6% |
| Navigation p95 (uncached router), ms | 826 | 515 | 37.7% |
| Visual feedback, ms (uncached router) | 23 | 13 | 43.5% |
| RSC wait, ms (uncached router) | 6 | 5 | 16.7% |
| API calls by useful content (uncached router) | 1 | 0 | 100.0% |
| JS transfer bytes (uncached router) | 0 | 0 | — |
| Image transfer bytes (uncached router) | 0 | 0 | — |
| Long main-thread tasks, ms (uncached router) | 0 | 0 | — |
| Navigation median (warm history), ms | 319 | 324 | -1.6% |
| Navigation p95 (warm history), ms | 458 | 817 | -78.4% |
| Visual feedback, ms (warm history) | 9 | 9 | 0.0% |
| RSC wait, ms (warm history) | 3 | 4 | -33.3% |
| API calls by useful content (warm history) | 1 | 0 | 100.0% |
| JS transfer bytes (warm history) | 0 | 0 | — |
| Image transfer bytes (warm history) | 0 | 0 | — |
| Long main-thread tasks, ms (warm history) | 0 | 0 | — |
| / → /genie router-cold median, ms | 473 | 371 | 21.6% |
| /genie → /discover router-cold median, ms | 327 | 515 | -57.5% |
| /discover → /restaurants/R001 router-cold median, ms | 349 | 354 | -1.4% |
| /restaurants/R001 → /cart router-cold median, ms | 324 | 325 | -0.3% |
| /cart → /genie router-cold median, ms | 348 | 339 | 2.6% |
| /genie → /orders router-cold median, ms | 360 | 242 | 32.8% |
| /orders → /preferences router-cold median, ms | 317 | 326 | -2.8% |
| /preferences → /profile router-cold median, ms | 312 | 324 | -3.8% |
| /profile → /discover router-cold median, ms | 826 | 331 | 59.9% |
| Dosa search, ms | 73 | 310 | -324.7% |
| Landing LCP, ms | 516 | 720 | -39.5% |
| Landing transfer JS, bytes | 395781 | 245993 | 37.8% |
| Landing transfer images, bytes | 410368 | — | — |
| Deterministic chat to dish card, ms | 947 | 718 | 24.2% |
| MCP search tool single sample, ms | 39 | 35 | 10.3% |
