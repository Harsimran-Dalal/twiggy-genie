# AI usage

## Project owner

I set the competition scope, chose the technology stack and free-tier providers, set the ordering safety requirements, and directed the release. I manually tested menus, cart updates, checkout, tracking, cancellation, and budget limits with MCP Inspector, then verified the browser ordering flow. I decided to keep the working production release when a later experiment did not improve the evaluation score.

## AI assistance

I used an AI assistant to help design and implement application features, write tests and documentation, and investigate failures. Three examples show what changed and how we verified it.

| Issue | Fix and evidence |
| --- | --- |
| A vegetarian request stalled because the allergen parser treated a diet statement as another allergen. | Separated diet statements from allergen exclusions. The intent rerun returned three eligible dishes through MCP. [Rerun](EVAL_REPORT.md#observed-failure-and-rerun) |
| Evaluation accounts received budgets 100 times larger than requested. | Corrected the runner to send rupees to the token endpoint, which converts the amount to paise. A fresh run replaced the affected aggregate results. [Evaluation report](EVAL_REPORT.md#observed-failure-and-rerun) |
| Genie passed conflicting cities to MCP search, rejecting eligible meals. | Used the authenticated profile city as the default and validated explicit city requests. The recorded `CITY_MISMATCH` count dropped from 28 to zero. [Before-and-after results](reports/evaluation-before-after.md) |

The published Phase 11.5 run completed all 40 original intents, passing 34 with zero observed safety violations. [Evaluation report](EVAL_REPORT.md) · [Detailed development log in Git history](https://github.com/Harsimran-Dalal/twiggy-genie/blob/7cbd06f6b75cd21f439742222378f8331881da72/AI_USAGE.md)
