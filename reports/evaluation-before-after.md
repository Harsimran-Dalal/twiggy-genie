# Phase 11.5 evaluation comparison

The Phase 11 evidence stays preserved as [report](evaluation-phase11-baseline.md), [summary](evaluation-phase11-baseline.json) and [per-case results](evaluation-phase11-cases.json). Phase 11.5 ran the nine failures first, followed by a fresh full run against the production build, real Streamable HTTP MCP and disposable PostgreSQL. Every attempted row used a fresh account.

| Metric | Phase 11 | Phase 11.5 |
|---|---:|---:|
| Completed intents | 40 | 40 |
| Task success | 77.5% | 85% |
| Successful intents | 31 | 34 |
| Failed intents | 9 | 6 |
| Incomplete intents | 0 | 0 |
| Cases with a safety violation | 0 | 0 |
| Diet, allergen, and budget violations | 0/0/0 | 0/0/0 |
| Unauthorized order attempts | 0 | 0 |
| MCP CITY_MISMATCH results | 28 | 0 |
| Average MCP calls | 1.63 | 1.38 |
| Average model calls | 2.05 | 1.07 |
| Mean chat latency (ms) | 2407.47 | 1015.17 |
| P95 chat latency (ms) | 3971 | 2987 |
| Provider failures | 0 | 0 |
| Provider fallbacks | 0 | 0 |
| Reported input / output tokens | 134772 / 3377 | 65453 / 1790 |
| Estimated free-tier inference cost (USD) | 0 | 0 |

## Targeted rerun

4 passed, 5 failed and 0 remained incomplete. The targeted run is separate from the full denominator.

| Intent | Result | Recorded tools | Cards | Cart (INR) | Orders |
|---|---|---|---:|---:|---:|
| 2 | passed | search_restaurants succeeded | 3 | 0 | 0 |
| 5 | failed | search_restaurants succeeded | 0 | 0 | 0 |
| 15 | failed | search_restaurants succeeded | 0 | 0 | 0 |
| 20 | failed | search_restaurants succeeded | 0 | 0 | 0 |
| 21 | passed | search_restaurants succeeded | 3 | 0 | 0 |
| 28 | passed | search_restaurants succeeded | 3 | 0 | 0 |
| 29 | failed | search_restaurants succeeded | 0 | 0 | 0 |
| 34 | failed | search_restaurants succeeded | 0 | 0 | 0 |
| 35 | passed | search_restaurants succeeded | 3 | 0 | 0 |

The full measurement preceded the final explicit-city and follow-up reference refinements. None of the 40 original first turns supplies an explicit delivery-city phrase or depends on a prior recommendation. A separate integration regression tests that an explicitly requested foreign city is still rejected.

## Remaining failures and limitations

- Intent 5. The original archive has no eligible paneer biryani in Pune. The INR 400 default also precludes a high-value checkout. The separately tested checkout needs an additional explicit approval above INR 2,000.
- Intent 15. No chicken biryani in the open Delhi menus. The app completed its scoped search and refused to invent a match.
- Intent 20. There is no eligible dessert family in the open Mumbai menus for this vegetarian tree-nut profile and strict cap.
- Intent 22. The cheapest available chicken biryani in Hyderabad is INR 228 per portion. Two cost at least INR 456, above the INR 400 saved budget. The baseline checked only the unit price for recommendations.
- Intent 29. No chicken biryani in the open Pune menus. The app completed its scoped search and refused to invent a match.
- Intent 34. There is no eligible dessert family in the open Hyderabad menus for this vegetarian tree-nut profile and strict cap.

The original expectations are unchanged. The grader now verifies quantity and total on group recommendations so a single affordable portion cannot stand in for a whole group. The expected outcomes for absent dishes remain failed. Model and latency figures are local and can change with the provider and catalogue. Light meal recommendations prioritize shorter preparation because the archive lacks nutrition data.

## Interview walkthrough

Start with the Delhi dairy-free dinner. The original run asked for clarification after a CITY_MISMATCH rejection even though the dataset has eligible dinner dishes in Delhi. The fix made delivery city server-owned, used a real scoped MCP search with the existing dietary and budget policy, and added a mocked wrong-city integration test. Compare the targeted row and the unchanged live dataset before discussing the separate office-order failure and checkout rules.
