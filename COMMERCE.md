# Twiggy Commerce

REST and MCP call the same server-side catalogue, cart and order services. Browser REST calls use the signed-in session. MCP calls use the authenticated bearer identity. Neither accepts an owner ID or an authoritative price from the request. All money is computed in integer paise and responses label amounts in INR.

## REST and MCP

| REST endpoint | Behavior |
|---|---|
| `POST /api/commerce/restaurants/search` | Find restaurants with at least one dish that matches the full query. |
| `POST /api/commerce/dishes/search` | Find matching dishes across restaurants in the user's delivery city. |
| `GET /api/commerce/restaurants/{restaurant_id}` | Return structured restaurant details and availability. |
| `GET /api/commerce/restaurants/{restaurant_id}/menu` | Return the eligible menu page. |
| `POST /api/commerce/menu` | Return an eligible menu page with a `restaurant_id` and optional search filters in the JSON body. |
| `GET /api/commerce/cart` | Return the user's cart, totals, ETA and any policy issues. |
| `PATCH /api/commerce/cart` | Add, set the quantity of, remove or swap an item, or clear the cart. |
| `DELETE /api/commerce/cart` | Clear the user's cart. |

See [CHECKOUT.md](CHECKOUT.md) for checkout, tracking, cancellation, and the authenticated live status endpoint.
See [MCP.md](MCP.md) for the remote transport, smoke test, Inspector, and Codex.

`/mcp` registers `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order` and `cancel_order`. The default add accepts `{"dish_id":"D0001","quantity":1}`. Set `operation` to `set`, `remove`, `swap` or `clear` for edits. Swap accepts `dish_id`, `replacement_dish_id` and an optional quantity, which defaults to the original quantity. Swapping into an existing line combines the quantities. A lone line can be swapped to another open restaurant in the delivery city.

Search accepts `city`, `cuisine`, `restaurant_name`, `dish_name`, `diet`, `vegetarian`, `jain_friendly`, exact or maximum spice, `excluded_allergens`, `max_price`, `price_comparison`, `min_rating`, `max_delivery_eta`, `availability`, `limit` and `offset`. Name and cuisine filters are case-insensitive substring matches. `min_rating` applies to restaurants in restaurant search and to dishes in dish or menu search. Search defaults to open restaurants. Explicit closed discovery shows availability for comparison. The menu, cart and checkout enforce that the restaurant is open.

## Delivery and policy

Haversine gives the great-circle distance between the restaurant and profile coordinates. Travel time is the ceiling of distance divided by `DELIVERY_SPEED_KMH`, converted to minutes. The default is 20 km/h, a rounded urban simulator assumption. Configure a speed from 5 to 80 km/h. Each cart models its one kitchen preparing items in parallel, so prep time is the longest dish prep time regardless of quantity. The cart adds one travel leg. Profiles without coordinates can browse and edit carts, and adding an ETA filter or previewing an order requires a location. [TomTom Bengaluru traffic report](https://www.tomtom.com/traffic-index/city/bengaluru/) · [TomTom Mumbai traffic report](https://www.tomtom.com/traffic-index/city/mumbai/)

Use `budget: {"amount":300,"comparison":"under"}` for a strict cart cap, or `at_most` for an inclusive cap. Dish search's `max_price` limits individual prices. A cart edit remembers any tighter semantic diet, allergen exclusions or hard cap, including restrictions supplied alongside a rejected policy change. Clearing lines retains those restrictions. Checkout clears the completed cart and its temporary restrictions. Search applies query restrictions without changing cart state. A caller setting a hard ordering constraint must pass it into a cart edit to carry it into checkout. The profile budget also applies to every checkout. Changing that default requires a separate authenticated profile action.

Rejected cart edits can return up to three eligible alternatives at the proposed quantity and remaining budget. A failed item edit leaves the original lines intact. Removing, reducing or clearing lines remains possible when a profile or catalogue change makes an existing cart ineligible. Preview and placement revalidate every remaining item. Allergen checks use the included catalogue labels.

The importer drops restaurant descriptions. Catalogue responses project named fields only, and the service uses structured availability, ingredients, prices and IDs for decisions. Evaluation fixtures stay out of the runtime.

## Checkout boundary

Preview provides a masked delivery address, INR amounts, ETA and a five-minute opaque confirmation identifier. The external MCP client must show the preview and obtain a distinct affirmative response before calling `place_order`. Above INR 2,000 the first placement request issues a short-lived second challenge and creates zero orders. The external client must show the additional warning, obtain a second distinct approval and send both identifiers on a later call. Twiggy can enforce the challenges and snapshot on the server. The external client's interface establishes whether a human saw and approved them.

Checkout locks the profile, cart and current catalogue rows, revalidates the policy and compares the quote with the preview. It consumes the confirmation, creates the order and immutable line snapshots, writes the initial status and clears the cart in a transaction. Orders progress using persisted placement time. Cancellation works during `PLACED` or `ACCEPTED`.

Apply the additive migration to the intended development branch, then use MCP Inspector with a fresh token. Try R001/D0001 as a Bengaluru vegetarian profile with an INR 500 budget, then repeat under a Jain profile. The vegetarian preview should show INR 343. The Jain cart add should fail with `DIET_CONFLICT`. [Guardrail coverage](GUARDRAIL_COVERAGE.md) · [Token setup](AUTHENTICATION.md)
