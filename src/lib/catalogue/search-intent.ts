import { combineRestrictions, unrestricted } from "@/lib/guardrails/commerce";
import { ApiError } from "@/lib/errors";
import { constraintsFor } from "@/lib/ai/intent";
import type { SearchInput } from "@/lib/validators/commerce";
import { exactCuisine, foodText, normalizeFood } from "./food-taxonomy";

export type SearchMode = "all" | "dish" | "restaurant" | "cuisine";
export type SearchRestaurant = {
  name: string;
  id: string;
  display_name: string;
};
export function matchesRestaurant(
  name: string,
  display: string,
  query: string,
) {
  const term = normalizeFood(query);
  return [name, display].some((value) =>
    (" " + normalizeFood(value) + " ").includes(" " + term + " "),
  );
}
function foodQuery(query: string) {
  // Keep monetary punctuation intact while normalizing diet and spice aliases.
  return query
    .normalize("NFKC")
    .replace(
      /\b(shakahari|teekha)\b|\u0936\u093e\u0915\u093e\u0939\u093e\u0930\u0940|\u0924\u0940\u0916\u093e/gi,
      (t) => foodText(t),
    );
}
export function resolveSearch(
  filters: SearchInput,
  places: SearchRestaurant[],
) {
  const { query, search_mode: mode = "all", ...fields } = filters;
  if (!query) return fields;
  const normalized = normalizeFood(query);
  if (
    mode === "restaurant" ||
    (mode === "all" &&
      places.some((p) =>
        [p.name, p.display_name].some(
          (name) => normalizeFood(name) === normalized,
        ),
      ))
  ) {
    return { ...fields, restaurant_name: fields.restaurant_name ?? query };
  }
  const interpreted = constraintsFor(foodQuery(query), {});
  if (interpreted.clarification)
    throw new ApiError("INVALID_SEARCH", 422, interpreted.clarification);
  const parsed = interpreted.next;
  const restrictions = combineRestrictions(
    combineRestrictions(unrestricted, parsed),
    fields,
  );
  const terms = foodText(
    foodQuery(query)
      .replace(
        /\b(?:under|below|less than|at most|up to|within)\s*(?:₹|rs\.?|inr)?\s*\d+(?:\.\d+)?(?:\s*minutes?)?/gi,
        " ",
      )
      .replace(
        /\b(?:no|without|avoid)\s+(?:peanuts?|tree[ _-]nuts?|dairy|gluten|soy|shellfish|eggs?)\b/gi,
        " ",
      )
      .replace(
        /\b(?:peanuts?|tree[ _-]nuts?|dairy|gluten|soy|shellfish|eggs?)[ -]free\b/gi,
        " ",
      )
      .replace(/(?:^|\s)(?:delivered|and)(?=\s|$)/gi, " "),
  )
    .split(" ")
    .filter(
      (w) =>
        ![
          "vegetarian",
          "veg",
          "veggie",
          "jain",
          "nonveg",
          "eggetarian",
          "spicy",
          "food",
          "meals",
        ].includes(w),
    )
    .join(" ");
  const cuisine = exactCuisine(terms);
  return {
    ...fields,
    diet: restrictions.diet,
    excluded_allergens: restrictions.excludedAllergens,
    budget: restrictions.hardBudget
      ? {
          amount: restrictions.hardBudget.paise / 100,
          comparison: restrictions.hardBudget.comparison,
        }
      : undefined,
    min_spice_level:
      Math.max(parsed.min_spice_level ?? 0, fields.min_spice_level ?? 0) ||
      undefined,
    max_delivery_eta:
      parsed.max_delivery_eta === undefined
        ? fields.max_delivery_eta
        : Math.min(
            parsed.max_delivery_eta,
            fields.max_delivery_eta ?? Infinity,
          ),
    ...(mode === "cuisine" ||
    (mode === "all" &&
      cuisine &&
      cuisine !== "Biryani" &&
      cuisine !== "Desserts")
      ? { cuisine: fields.cuisine ?? cuisine ?? terms }
      : terms
        ? { dish_name: fields.dish_name ?? terms }
        : {}),
  };
}
