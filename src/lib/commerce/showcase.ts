import "server-only";
import { and, eq } from "drizzle-orm";
import { restaurants } from "@/lib/db/schema";
import {
  catalogueRows,
  dishInfo,
  restaurantInfo,
  summarizeRestaurant,
  type DishInfo,
  searchRestaurants,
  type CommerceDatabase,
  type Actor,
} from "./catalogue";
import { speedFromEnvironment } from "./eta";
import type { DeliveredMemory } from "./preference-memory";
import { mealWindow, mealWindows } from "./meal-time";
import { family } from "@/lib/images/food-images";
import type { Recommendation } from "@/types/genie";
export type Place = Awaited<
  ReturnType<typeof searchRestaurants>
>["restaurants"][number];
export async function showcase(
  db: CommerceDatabase,
  city: string,
  actor?: Actor,
) {
  if (actor)
    return (await searchRestaurants(db, actor, { limit: 50 })).restaurants;
  const rows = await catalogueRows(db)
    .where(and(eq(restaurants.city, city), eq(restaurants.is_open, true)))
    .orderBy(restaurants.id);
  const places = new Map<
    string,
    ReturnType<typeof restaurantInfo> & { matching_dishes: DishInfo[] }
  >();
  const speed = speedFromEnvironment();
  for (const row of rows) {
    const id = row.restaurant.id;
    const place = places.get(id) ?? {
      ...restaurantInfo(row.restaurant),
      matching_dishes: [],
    };
    place.matching_dishes.push(
      dishInfo(row, { latitude: null, longitude: null }, speed),
    );
    places.set(id, place);
  }
  return [...places.values()].map(({ matching_dishes, ...place }, i) =>
    summarizeRestaurant(place, matching_dishes, undefined, "all", i),
  );
}

export function picks(
  places: Place[],
  preferred: string[] = [],
  memory?: DeliveredMemory,
  slot: keyof typeof mealWindows = mealWindow(),
) {
  const meal = mealWindows[slot];
  const score = (place: Place, dish: Place["matching_dishes"][number]) => {
    const budget = memory?.typicalBudgetInr;
    const spice = memory?.typicalSpice;
    return (
      place.rating +
      dish.rating +
      (meal.dish.test(dish.name) ? 3 : 0) +
      (meal.cuisines.includes(place.cuisine) ? 1 : 0) +
      (preferred.some(
        (name) => name.toLowerCase() === place.cuisine.toLowerCase(),
      )
        ? 2
        : 0) +
      (memory?.cuisines.includes(place.cuisine) ? 0.55 : 0) +
      Math.min(
        1,
        (memory?.restaurantCounts.get(place.restaurant_id) ?? 0) * 0.2,
      ) +
      Math.min(1, (memory?.dishCounts.get(dish.dish_id) ?? 0) * 0.25) +
      (budget != null && dish.price_inr <= budget ? 0.4 : 0) +
      (spice != null ? 0.5 - Math.abs(dish.spice_level - spice) * 0.1 : 0)
    );
  };
  const ranked = places
    .flatMap((place) =>
      place.matching_dishes.map((dish) => ({
        place,
        dish,
        score: score(place, dish),
      })),
    )
    .sort(
      (a, b) =>
        b.score - a.score || a.dish.dish_id.localeCompare(b.dish.dish_id),
    );
  const used = new Set<string>(),
    result: Recommendation[] = [];
  for (const { place, dish } of ranked) {
    const key = family(dish.name);
    if (used.has(key)) continue;
    used.add(key);
    result.push({ ...dish, restaurant_name: place.display_name });
    if (result.length === 8) break;
  }
  return result;
}

export function quickStarts(eligible: Recommendation[]) {
  const used = new Set<string>();
  function find(test: (d: Recommendation) => boolean) {
    const dish = eligible.find((d) => test(d) && !used.has(family(d.name)));
    if (dish) used.add(family(dish.name));
    return dish?.name ?? null;
  }
  return [
    find((d) => d.spice_level >= 3 && d.price_inr < 300),
    find((d) => d.eta_minutes !== null && d.eta_minutes <= 30),
    find(
      (d) =>
        d.price_inr < 200 &&
        !/jamun|rasmalai|custard|brownie|chikki/i.test(d.name),
    ),
    find((d) => /jamun|rasmalai|custard|brownie|chikki/i.test(d.name)),
    find((d) =>
      /noodles|chaat|puri|bhaji|pav|salad|manchurian/i.test(d.name),
    ) ?? find(() => true),
    find((d) => /dosa|paneer|thali|khichdi|rice|paratha|biryani/i.test(d.name)),
  ];
}
