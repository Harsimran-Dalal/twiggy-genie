# Conversational recommendations

Genie streams one short introduction and a typed `recommendations` event. Each card includes `dish_id`, `restaurant_id`, `dish_name`, `restaurant_name`, `image`, `price` in INR, `eta` in minutes or null, `rating`, `veg_type`, `spice_level`, and `allergens`. The photo maps to an existing local catalogue asset. Prices, availability, dietary information, and estimates come from the authenticated MCP result.

Cards send a structured action and the exact dish ID to `POST /api/chat`. Add uses the authenticated `add_to_cart` tool. A delivery limit can require a targeted ETA recheck first. View details opens the card's existing facts locally. Ask Genie uses a fresh exact lookup to summarize the selected dish. Comparison actions use a fresh reference and look in the same cuisine. Cheaper uses a strict lower price. Less spicy uses a lower heat rating and only relaxes the earlier spice minimum. The user’s diet, allergens, budget and delivery limit remain in effect.

Recommendation text does not enumerate the cards. Identifiers stay in structured data for actions. Redisplayed legacy recommendation lists are replaced with a short summary. New saved recommendations continue to resolve against the user's current eligible catalogue after reopening a conversation.

For a local check, sign in as a Bengaluru vegetarian test user, set a delivery location and enough budget, and ask for the menu for R001 in a fresh conversation. Compare the two Rava Upma cards. Open one, try the comparison actions, and explicitly add the other. The activity panel shows the MCP tools used and the cart shows the selected price and quantity.
