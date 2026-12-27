import { categories, dishMatches } from "./food-taxonomy";
import type { Place } from "@/lib/commerce/showcase";

export function categoryChoices(places: Place[]) {
  const dishes = places.flatMap((place) => place.matching_dishes);
  return categories.flatMap(([label, term]) => {
    const match = dishes.find((dish) => dishMatches(dish.name, term));
    return match ? [{ label, dishName: match.name }] : [];
  });
}
export type CategoryChoice = ReturnType<typeof categoryChoices>[number];

export function restaurantCardSummary(place: Place) {
  const dishes = place.matching_dishes;
  return {
    restaurant_id: place.restaurant_id,
    display_name: place.display_name,
    cuisine: place.cuisine,
    rating: place.rating,
    is_open: place.is_open,
    match_reason: place.match_reason,
    minimum_matching_eta: place.minimum_matching_eta,
    minimum_matching_price: place.minimum_matching_price,
    matching_dish_count: place.matching_dish_count,
    representative_image: place.representative_image,
    representativeName: place.representative_dish?.name,
    dishNames: [...new Set(dishes.map((d) => d.name))].slice(0, 3),
    hasVegetarian: dishes.some((d) => d.veg_type === "veg"),
  };
}
export type RestaurantSummary = ReturnType<typeof restaurantCardSummary>;
