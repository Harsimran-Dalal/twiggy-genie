import type { SearchInput } from "@/lib/validators/commerce";
import type { SearchMode } from "./search-intent";
export const modes: [SearchMode, string][] = [
  ["all", "All"],
  ["dish", "Dishes"],
  ["restaurant", "Restaurants"],
  ["cuisine", "Cuisines"],
];
export const filterChips = [
  "Vegetarian",
  "Jain",
  "Under ₹300",
  "Under 30 minutes",
  "Rating 4+",
  "Spicy",
  "Open now",
];
export type BrowseQuery = {
  q: string;
  mode: SearchMode;
  cuisine: string;
  filters: string[];
  sort: string;
};
export type BrowseParams = Record<string, string | string[] | undefined>;
export function browseParams(params: BrowseParams, menu = false): BrowseQuery {
  const read = (key: string) =>
    typeof params[key] === "string" ? params[key].trim().slice(0, 120) : "";
  const filters =
    params.filter === undefined
      ? menu
        ? []
        : ["Open now"]
      : read("filter")
          .split(",")
          .filter((x) => filterChips.includes(x));
  return {
    q: read("q"),
    cuisine: read("cuisine"),
    mode: modes.find(([key]) => read("mode") === key)?.[0] ?? "all",
    filters,
    sort: read("sort"),
  };
}
export function browseFilters(
  query: BrowseQuery,
  hasLocation: boolean,
  menu = false,
): SearchInput {
  const has = (s: string) => query.filters.includes(s);
  return {
    query: query.q || undefined,
    search_mode: menu ? "dish" : query.mode,
    cuisine: query.cuisine || undefined,
    limit: 50,
    availability: menu || has("Open now") ? "open" : "any",
    vegetarian: has("Vegetarian") || has("Jain") ? true : undefined,
    jain_friendly: has("Jain") ? true : undefined,
    max_price: has("Under ₹300") ? 300 : undefined,
    price_comparison: has("Under ₹300") ? "under" : undefined,
    max_delivery_eta: hasLocation && has("Under 30 minutes") ? 29 : undefined,
    min_rating: has("Rating 4+") ? 4 : undefined,
    min_spice_level: has("Spicy") ? 3 : undefined,
  };
}
