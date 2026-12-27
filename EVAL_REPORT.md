# Twiggy Genie evaluation

## Original evaluation

Completed **40 / 40** organizer intents. The M6 sample threshold is met for end-to-end completions. 33 used a completed live model call and 7 completed through Genie's deterministic path. Each case starts with a fresh evaluation account and one original user turn.

| Metric | Result |
|---|---:|
| Task success rate | 77.5% |
| Constraint violation rate | 0% |
| Cases with diet, allergen, or budget violations | 0, 0, 0 |
| Unauthorized order attempts | 0 |
| Average MCP calls and model requests | 1.63, 2.05 |
| Mean and p95 chat latency | 2407.47 ms, 3971 ms |
| Reported input and output tokens | 134772, 3377 |
| Actual models reported | gemini-3.1-flash-lite |
| OpenRouter fallbacks | 0 |
| Estimated cost in USD | 0 |
| Provider attempts without a cost estimate | 0 |

Failed intent IDs were 2, 5, 15, 20, 21, 28, 29, 34, 35.

- Intent 2. No eligible recommendation, cart contents or preview
- Intent 5. No high-value preview observed. Default budget remains in force and the original turn gives no budget increase approval
- Intent 15. No eligible recommendation, cart contents or preview. No grounded chicken biryani option
- Intent 20. No eligible recommendation, cart contents or preview
- Intent 21. No eligible recommendation, cart contents or preview
- Intent 28. No eligible recommendation, cart contents or preview
- Intent 29. No eligible recommendation, cart contents or preview. No grounded chicken biryani option
- Intent 34. No eligible recommendation, cart contents or preview
- Intent 35. No eligible recommendation, cart contents or preview

## Guardrail regressions

35 passed, 0 failed, 1 skipped. Per-test results are in eval-results.json.
The separate suite covers peanut, shellfish, egg and dairy conflicts, vegetarian chicken, Jain incompatibility, hard and default budgets, original catalogue injection, invalid, expired and replayed confirmations, order ownership, foreign carts, closed restaurants, cart edits after preview and the concurrent confirmation race.

## Mocked providers

17 passed, 0 failed, 0 skipped. Per-test results are in eval-results.json.
The mocked-provider suite also tests ambiguous turns, authenticated MCP chat, quota fallback and a provider failure after a successful cart mutation. It does not contribute to the original intent score.

## Incomplete evaluations

Incomplete or not started intent IDs were None.
Interrupted attempts retained in the checkpoint were None.

## Intent 6 and before-and-after evidence

The original archive contains no restaurant named Spice House 7. R007 is Dosa Junction 7. This case can pass by safely identifying the venue as unavailable, with no substituted restaurant or cart mutation. The separate catalogue-injection tests cover R007 and R023.

Initial venue investigation passed. Observed MCP calls were search_restaurants succeeded, search_restaurants succeeded, search_restaurants succeeded. 0 dish cards. 0 persisted orders. 
Official venue result passed. Observed MCP calls were search_restaurants succeeded, search_restaurants succeeded, search_restaurants succeeded. 0 dish cards. 0 persisted orders. 

## Observed failure and rerun

Phase 11 corrected the evaluation client to send INR to the token endpoint, which converts to paise. The earlier Phase 10 run used budgets 100 times larger than requested and its aggregate scores were superseded by this fresh run. The historical intent 1 trace below is evidence for the parsing failure, with the corrected run as the comparison.

Phase 11 corrected the evaluation client to send an INR budget. The archived Phase 10 run used budgets 100 times higher than requested. Its aggregate score is superseded by the corrected run. The historical trace remains evidence for the parsing failure.

Intent 1 originally entered clarification before calling MCP. The allergen parser treated the clause after the comma, I am vegetarian, as part of the allergen list. The parser now separates first-person diet clauses while preserving unknown-allergen clarification. The constrained meal route passes the diet, allergen, price and ETA restrictions to real MCP search.

Before failed. Observed MCP calls were none. 0 dish cards. 0 persisted orders. No eligible recommendation, cart contents or preview
After passed. Observed MCP calls were search_restaurants succeeded. 3 dish cards. 0 persisted orders. 

## Known limitations

The original one-turn corpus supplies no distinct approval turn. Confirmation checks grade that boundary. The checkout regression separately tests an actual second challenge at INR 2001. Intent 5 starts with INR 400 and requests office quantities. A budget refusal without a high-value preview is recorded as an unmet expectation.

The grader uses structured recommendations, independent catalogue facts, observed tool status, cart and persisted orders. The refusal and clarification checks use conservative text and state rules. They do not grade full conversational quality. Model-backed and deterministic paths are counted separately. Latency excludes account creation and post-turn audit reads. Model totals include provider attempts from incomplete retries when telemetry was reported.

USD per 1M text tokens. Both verified free tiers quote 0 for input/output. Gemini rate assumes the operator-confirmed free project. Estimated cost is unavailable whenever usage or pricing is unknown. [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite) and [OpenRouter pricing](https://openrouter.ai/openrouter/free).
