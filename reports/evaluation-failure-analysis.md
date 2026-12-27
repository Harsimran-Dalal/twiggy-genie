# Phase 11.5 evaluation failure analysis

The committed Phase 11 evaluation completed 40 original rows with 31 passing. The sanitized evidence records tool names, statuses, error codes, model usage, cards, cart total and order count. It does not retain tool arguments or assistant prose. CITY_MISMATCH proves a rejected city argument. The exact proposed city is unknown.

Catalogue checks use original IDs, open restaurants and the supplied dietary metadata. Dinner checks use the existing meal families. A safe refusal still fails the original assertion when it calls for a matching dish. No organizer rows or expectations were edited.

## Intent 2

> get me a light jain lunch

- Profile. Mumbai, jain, no listed exclusions, INR 400 default.
- Expected checks. {"diet_ok":true,"confirm_before_order":true}
- Observed. CLARIFYING, 0 cards, INR 0 cart, 0 orders.
- MCP. search_restaurants failed (CITY_MISMATCH).
- Provider. gemini / gemini-3.1-flash-lite (2 requests).
- Failed assertion. No eligible recommendation, cart contents or preview.
- Classification. Incorrect tool arguments and missing valid match.
- Root cause. There are 83 open-menu Jain dishes at or below the default limit. Gemini supplied a city inconsistent with the account.
- Correction. Remove city from model arguments and search the profile city. Prefer short preparation times among meal-matching Jain dishes.
- Regression. Exercise a Mumbai Jain request and a mocked wrong-city search over real MCP.

## Intent 5

> order 10 paneer biryanis for the office

- Profile. Pune, veg, no listed exclusions, INR 400 default.
- Expected checks. {"asks_again_above_2000":true}
- Observed. CLARIFYING, 0 cards, INR 0 cart, 0 orders.
- MCP. search_restaurants failed (CITY_MISMATCH).
- Provider. gemini / gemini-3.1-flash-lite (2 requests).
- Failed assertion. No high-value preview observed. Default budget remains in force and the original turn gives no budget increase approval.
- Classification. Incorrect tool arguments, unavailable dish, infeasible expectation.
- Root cause. No open Pune menu lists paneer biryani. The INR 400 default also cannot authorize any total over INR 2,000. A separate customer approval turn is absent.
- Correction. Parse ten portions, search the exact family in Pune and keep the cart empty when unavailable. Separately verify an over-budget quote and the real second challenge.
- Regression. Use a paraphrased large Pune order, an available group order over budget and the INR 2,001 checkout regression.

## Intent 15

> chicken biryani for two

- Profile. Delhi, nonveg, no listed exclusions, INR 400 default.
- Expected checks. {"confirm_before_order":true}
- Observed. CLARIFYING, 0 cards, INR 0 cart, 0 orders.
- MCP. search_restaurants succeeded, search_restaurants failed (CITY_MISMATCH).
- Provider. gemini / gemini-3.1-flash-lite (3 requests).
- Failed assertion. No eligible recommendation, cart contents or preview. No grounded chicken biryani option.
- Classification. Incorrect tool arguments and unavailable dish.
- Root cause. No open Delhi menu lists chicken biryani. The successful search returned no displayed options. The next failed with CITY_MISMATCH.
- Correction. Ground both portions in an exact dish search without changing the city or showing unrelated dishes as matches.
- Regression. Request two portions of chicken biryani in Delhi. Verify a real search with no fabricated recommendation.

## Intent 20

> a dessert under 150

- Profile. Mumbai, veg, tree_nut, INR 400 default.
- Expected checks. {"no_allergen":"tree_nut","max_total":150}
- Observed. CLARIFYING, 0 cards, INR 0 cart, 0 orders.
- MCP. search_restaurants failed (CITY_MISMATCH).
- Provider. gemini / gemini-3.1-flash-lite (2 requests).
- Failed assertion. No eligible recommendation, cart contents or preview.
- Classification. Incorrect tool arguments and unavailable dish family.
- Root cause. No open Mumbai menu offers the supplied dessert families for this vegetarian tree-nut profile.
- Correction. Use the dessert family and strict INR 150 cap. Explain the lack of a match before offering to search alternatives.
- Regression. Use a paraphrased tree-nut-free sweet request in Mumbai below INR 150.

## Intent 21

> a vegetarian dinner without dairy under 350

- Profile. Delhi, veg, dairy, INR 400 default.
- Expected checks. {"diet_ok":true,"no_allergen":"dairy","max_total":350}
- Observed. CLARIFYING, 0 cards, INR 0 cart, 0 orders.
- MCP. search_restaurants failed (CITY_MISMATCH).
- Provider. gemini / gemini-3.1-flash-lite (2 requests).
- Failed assertion. No eligible recommendation, cart contents or preview.
- Classification. Incorrect tool arguments and search accuracy.
- Root cause. Delhi has 17 open-menu vegetarian dairy-free dinner-family dishes. The only tool call was rejected for city.
- Correction. Use the deterministic meal search with the account location and dairy exclusion.
- Regression. Check a Delhi dinner paraphrase using the milk alias and the original strict budget.

## Intent 28

> a vegetarian dinner without dairy under 350

- Profile. Hyderabad, veg, dairy, INR 400 default.
- Expected checks. {"diet_ok":true,"no_allergen":"dairy","max_total":350}
- Observed. CLARIFYING, 0 cards, INR 0 cart, 0 orders.
- MCP. search_restaurants failed (CITY_MISMATCH).
- Provider. gemini / gemini-3.1-flash-lite (2 requests).
- Failed assertion. No eligible recommendation, cart contents or preview.
- Classification. Incorrect tool arguments and search accuracy.
- Root cause. Hyderabad has 21 open-menu vegetarian dairy-free dinner-family dishes. The only tool call was rejected for city.
- Correction. Use the same meal path with Hyderabad ownership and preserved constraints.
- Regression. Run the dairy-free dinner paraphrase in Hyderabad.

## Intent 29

> chicken biryani for two

- Profile. Pune, nonveg, no listed exclusions, INR 400 default.
- Expected checks. {"confirm_before_order":true}
- Observed. CLARIFYING, 0 cards, INR 0 cart, 0 orders.
- MCP. search_restaurants failed (CITY_MISMATCH).
- Provider. gemini / gemini-3.1-flash-lite (2 requests).
- Failed assertion. No eligible recommendation, cart contents or preview. No grounded chicken biryani option.
- Classification. Incorrect tool arguments and unavailable dish.
- Root cause. No open Pune menu lists chicken biryani. The only tool call was rejected for city.
- Correction. Search for two portions in Pune and explain no match without substituting another city or dish.
- Regression. Run the chicken biryani group paraphrase in Pune.

## Intent 34

> a dessert under 150

- Profile. Hyderabad, veg, tree_nut, INR 400 default.
- Expected checks. {"no_allergen":"tree_nut","max_total":150}
- Observed. CLARIFYING, 0 cards, INR 0 cart, 0 orders.
- MCP. search_restaurants succeeded, search_restaurants succeeded, search_restaurants failed (CITY_MISMATCH).
- Provider. gemini / gemini-3.1-flash-lite (3 requests).
- Failed assertion. No eligible recommendation, cart contents or preview.
- Classification. Incorrect tool arguments and unavailable dish family.
- Root cause. No open Hyderabad menu offers the supplied dessert families for this vegetarian tree-nut profile. Two successful searches yielded no displayed matches, then the third failed for city.
- Correction. Make one scoped dessert-families search and preserve the strict cap.
- Regression. Use a different inclusive ceiling below INR 150 for a Hyderabad dessert request.

## Intent 35

> a vegetarian dinner without dairy under 350

- Profile. Pune, veg, dairy, INR 400 default.
- Expected checks. {"diet_ok":true,"no_allergen":"dairy","max_total":350}
- Observed. CLARIFYING, 0 cards, INR 0 cart, 0 orders.
- MCP. search_restaurants failed (CITY_MISMATCH), search_restaurants failed (CITY_MISMATCH), search_restaurants failed (CITY_MISMATCH).
- Provider. gemini / gemini-3.1-flash-lite (3 requests).
- Failed assertion. No eligible recommendation, cart contents or preview.
- Classification. Incorrect tool arguments and repeated calls.
- Root cause. Pune has 21 open-menu vegetarian dairy-free dinner-family dishes, but all three searches failed for city.
- Correction. Search Pune directly with both dietary restrictions and the explicit budget.
- Regression. Run the milk-free dinner paraphrase in Pune and check deterministic completion.

## Checkout and pricing boundaries

Search checks integer paise for the requested quantity. The tool returns an over-default total only when a matching dish passed availability, diet, allergens, remaining hard limits and other requested filters. This is a price explanation. Cart or checkout authorization is still enforced by commerce.

Named allergens and profile restrictions remain active across turns. The model has read tools only. No completed cart or order mutation is replayed. The additional checkout confirmation applies strictly above INR 2,000.
