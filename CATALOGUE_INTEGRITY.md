# Catalogue integrity

## Source and brand identity

The organizer catalogue contains 120 restaurants and 3,000 dishes across six cities. Restaurant names sometimes advertise dishes absent from the menu. The application preserves the source files, IDs, canonical names, menu relations, prices, ratings, allergens, diet classifications, prep times, availability, coordinates and historical order snapshots.

The five restaurant, dish and intent source files match the organizer ZIP byte for byte by SHA-256.

The versioned alias map is keyed by restaurant ID. It changes the presentation of 44 names with unsupported food terms. Existing names without those terms remain unchanged. Aliases are fictional names for the simulator. They are unique within each city and shown on cards, menu pages, the cart, Genie, checkout and order history. Restaurant details identify the alias's original catalogue name. The wire contract retains the canonical `name` and adds `original_name` and `display_name`. External order snapshots retain their stored names. The UI resolves those names using the order's restaurant ID.

Run `npm run audit:catalogue` to rebuild the reports. Review unsupported terms and alias choices for a revised dataset, then use `npm run audit:catalogue -- --refresh-aliases` to extend the versioned map. Existing aliases stay stable. The runtime uses the original name for any new ID that has not been through the alias audit yet.

## Search

The same commerce service powers discovery, filtered menus, REST and MCP. It checks the joined restaurant and dish row against city, availability, query terms, dish attributes, profile and cart dietary restrictions, allergen exclusions, paise limits and estimated delivery. A restaurant enters the results when an eligible dish row passes those checks. The service groups those rows before pagination and derives match counts, price and ETA from the matching rows. An eligible count describes the profile and budget baseline before text and optional structured filters. Minimum price and minimum ETA are independent summaries.

All mode interprets an exact full original name or alias as a restaurant lookup. It recognizes explicit cuisines and applies normalized dish-token matching to food terms. Biryani and desserts are supported as food queries. The Dishes, Restaurants and Cuisines modes select the relevant field explicitly. Typed fields remain available to clients. NFKC, token boundaries and a controlled alias list support variations such as dosai, biriyani, panir, noodles and gulabjamun. Unknown spellings are not matched fuzzily. Empty results offer another search without changing saved restrictions.

Genie uses authenticated MCP for catalogue lookup. An explicit venue and dish request checks the eligible menu of the resolved venue before presenting results. For an ambiguous venue it asks the user to identify the restaurant. The assistant receives compact fields from verified tools and never uses a restaurant name or description as evidence that a dish exists.

## Images and manual review

Restaurant images are selected from actual eligible rows, favoring mapped dish families. The image can vary across cards when several photographed families qualify. A neutral Genie image covers cases without eligible artwork. The audit identified 15 North Indian menus where the old generic Veg Thali image could imply a dish missing from those menus. In the generated report, all 120 current default images link to actual menu families.

The 48 WebP assets were reviewed together as a contact sheet. Chocolate Brownie and Rasmalai pair correctly with dessert results, and the two dosa images represent the same rolled-dosa presentation. Specific variant portions and ingredients remain unverified in illustrations. The photos are generated family illustrations and cannot establish allergens or dietary eligibility. Menu metadata controls those checks. The original names “Coastal,” “Dragon,” “Spice” and “Royal” can be stylistic. The review flags explicit unsupported food claims. Cuisine labels are checked against compatible menu families and retain the organizer's classification. [Image provenance](IMAGE_CREDITS.md)

## Results

Bengaluru's old combined text filter matched R001, R007, R025, R085 and R097 for dosa. With a nonveg profile, no excluded allergens and no additional limit, the corrected search returns R001 with seven matches and R085 with eight. The Bengaluru source contains no biryani dishes. An exact lookup for “Dosa Junction 7” returns R007 as Sugar & Spoon with its dessert menu.

The before-and-after audit covers all 46 families in six cities, or 276 searches. The legacy matcher had four false positives across exact family cases and zero false negatives. The corrected matcher had zero false positives and zero false negatives. The separate broad dosa example records its three name-only hits. The JSON report contains source checksums, per-restaurant audit rows, dish prices and sample ETAs at the documented city-centre locations. Actual ETAs use the customer's coordinates and configured speed. [Audit summary](reports/catalogue-audit.md) · [Machine-readable report](reports/catalogue-audit.json)
