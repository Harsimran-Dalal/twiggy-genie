# Performance before

Windows Chromium, 1440 × 900, Node 24 and disposable loopback PostgreSQL. Use the per-mode JSON for individual observations. Router-cold samples start on a fresh document at the source route. History-warm samples repeat the same transition. Per-route medians use three observations. Aggregate navigation p95 uses 27 observations in each mode and bucket.

## development

| Navigation | Router-cold median ms | History-warm median ms |
|---|---:|---:|
| / → /genie | 683 | 472 |
| /genie → /discover | 587 | 332 |
| /discover → /restaurants/R001 | 403 | 829 |
| /restaurants/R001 → /cart | 605 | 824 |
| /cart → /genie | 432 | 820 |
| /genie → /orders | 565 | 819 |
| /orders → /preferences | 423 | 345 |
| /preferences → /profile | 73 | 819 |
| /profile → /discover | 388 | 821 |
| browser back | — | 22 |
| browser forward | — | 72 |
| search dosa | 389 | — |

uncached router aggregate median 543 ms and p95 1062 ms. Median server wait 37 ms for observed RSC responses. Median first visible route feedback 102 ms.

warm history aggregate median 818 ms and p95 835 ms. Median server wait 29 ms for observed RSC responses. Median first visible route feedback 15 ms.

First document LCP 464 ms, TTFB 37 ms, script transfer 1673438 bytes, image transfer 410368 bytes and observed CLS 0.0003. This document sample was captured once per mode.

Deterministic authenticated chat returned a dish card in 1043 ms. Tool activity was “Matching restaurants checked search_restaurants 45 ms Done”. This turn required no model inference.

## production

| Navigation | Router-cold median ms | History-warm median ms |
|---|---:|---:|
| / → /genie | 473 | 326 |
| /genie → /discover | 327 | 324 |
| /discover → /restaurants/R001 | 349 | 329 |
| /restaurants/R001 → /cart | 324 | 317 |
| /cart → /genie | 348 | 458 |
| /genie → /orders | 360 | 325 |
| /orders → /preferences | 317 | 316 |
| /preferences → /profile | 312 | 310 |
| /profile → /discover | 826 | 316 |
| browser back | — | 12 |
| browser forward | — | 24 |
| search dosa | 73 | — |

uncached router aggregate median 348 ms and p95 826 ms. Median server wait 6 ms for observed RSC responses. Median first visible route feedback 23 ms.

warm history aggregate median 319 ms and p95 458 ms. Median server wait 3 ms for observed RSC responses. Median first visible route feedback 9 ms.

First document LCP 516 ms, TTFB 81 ms, script transfer 395781 bytes, image transfer 410368 bytes and observed CLS 0.0005. This document sample was captured once per mode.

Deterministic authenticated chat returned a dish card in 947 ms. Tool activity was “Matching restaurants checked search_restaurants 39 ms Done”. This turn required no model inference.


The report does not attribute browser waits to WAN latency. It does not report a provider's first-token time, lab INP, or React production render counts.
