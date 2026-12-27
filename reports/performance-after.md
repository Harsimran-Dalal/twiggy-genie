# Performance after

Windows Chromium, 1440 × 900, Node 24 and disposable loopback PostgreSQL. Use the per-mode JSON for individual observations. Router-cold samples start on a fresh document at the source route. History-warm samples repeat the same transition. Per-route medians use three observations. Aggregate navigation p95 uses 27 observations in each mode and bucket.

## development

| Navigation | Router-cold median ms | History-warm median ms |
|---|---:|---:|
| / → /genie | 578 | 382 |
| /genie → /discover | 722 | 612 |
| /discover → /restaurants/R001 | 1033 | 863 |
| /restaurants/R001 → /cart | 437 | 824 |
| /cart → /genie | 474 | 354 |
| /genie → /orders | 197 | 441 |
| /orders → /preferences | 410 | 327 |
| /preferences → /profile | 106 | 830 |
| /profile → /discover | 431 | 376 |
| browser back | — | 33 |
| browser forward | — | 108 |
| search dosa | 324 | — |

uncached router aggregate median 571 ms and p95 1936 ms. Median server wait 50 ms for observed RSC responses. Median first visible route feedback 11 ms.

warm history aggregate median 441 ms and p95 874 ms. Median server wait 42 ms for observed RSC responses. Median first visible route feedback 16 ms.

First document LCP 2468 ms, TTFB 1605 ms, script transfer 1672753 bytes, image transfer 410368 bytes and observed CLS 0.0004. This document sample was captured once per mode.

Deterministic authenticated chat returned a dish card in 1686 ms. Tool activity was “Matching restaurants checked search_restaurants 100 ms Done”. This turn required no model inference.

## production

| Navigation | Router-cold median ms | History-warm median ms |
|---|---:|---:|
| / → /genie | 371 | 136 |
| /genie → /discover | 515 | 346 |
| /discover → /restaurants/R001 | 354 | 331 |
| /restaurants/R001 → /cart | 325 | 322 |
| /cart → /genie | 339 | 333 |
| /genie → /orders | 242 | 333 |
| /orders → /preferences | 326 | 312 |
| /preferences → /profile | 324 | 323 |
| /profile → /discover | 331 | 324 |
| browser back | — | 14 |
| browser forward | — | 26 |
| search dosa | 310 | — |

uncached router aggregate median 332 ms and p95 515 ms. Median server wait 5 ms for observed RSC responses. Median first visible route feedback 13 ms.

warm history aggregate median 324 ms and p95 817 ms. Median server wait 4 ms for observed RSC responses. Median first visible route feedback 9 ms.

First document LCP 720 ms, TTFB 265 ms, script transfer 245993 bytes, image transfer 0 bytes and observed CLS 0.0000. This document sample was captured once per mode.

Deterministic authenticated chat returned a dish card in 718 ms. Tool activity was “Matching restaurants checked search_restaurants 35 ms Done”. This turn required no model inference.

## Local database probes

Warm local read probes. Cart legacy is the prior empty-cart statement sequence. Auth probe is an index miss using a synthetic digest. Timings do not include app middleware or remote handshake.

| Path | SQL statements | Median ms | p95 ms |
|---|---:|---:|---:|
| city_catalogue | 1 | 1.778 | 2.980 |
| menu | 1 | 0.283 | 0.413 |
| auth_index_probe | 1 | 0.098 | 0.428 |
| empty_cart_legacy | 4 | 0.747 | 2.682 |
| cart_join | 1 | 0.728 | 0.968 |

The report does not attribute browser waits to WAN latency. It does not report a provider's first-token time, lab INP, or React production render counts.
