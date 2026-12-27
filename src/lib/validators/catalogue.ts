import { z } from "zod";

const restaurantId = z.string().regex(/^R\d{3}$/);
const rating = z.number().min(0).max(5);

export const catalogueCities = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
] as const;

export const catalogueAllergens = [
  "gluten",
  "tree_nut",
  "peanut",
  "soy",
  "dairy",
  "egg",
  "shellfish",
] as const;

const restaurantRow = z.object({
  id: restaurantId,
  name: z.string().min(1),
  city: z.enum(catalogueCities),
  cuisine: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  rating,
  open_hours: z.string().min(1),
  is_open: z.boolean(),
  price_band: z.int().min(1).max(4),
});

const dishRow = z.object({
  id: z.string().regex(/^D\d{4}$/),
  restaurant_id: restaurantId,
  name: z.string().min(1),
  veg_type: z.enum(["veg", "egg", "nonveg"]),
  jain_friendly: z.boolean(),
  spice_level: z.int().min(0).max(5),
  allergens: z.array(z.enum(catalogueAllergens)),
  price: z
    .int()
    .min(1)
    .max(Math.floor(2_147_483_647 / 100)),
  prep_minutes: z.int().min(1),
  rating,
});

export function parseCatalogue(restaurantData: unknown, dishData: unknown) {
  const restaurants = z
    .array(restaurantRow.extend({ description: z.string() }))
    .length(120)
    .parse(restaurantData)
    .map((row) => restaurantRow.parse(row));
  const dishes = z.array(dishRow).length(3000).parse(dishData);
  const counts = new Map(restaurants.map(({ id }) => [id, 0]));

  if (
    counts.size !== restaurants.length ||
    new Set(dishes.map(({ id }) => id)).size !== dishes.length
  ) {
    throw new Error("Catalogue contains duplicate IDs.");
  }

  for (const { restaurant_id } of dishes) {
    const count = counts.get(restaurant_id);
    if (count === undefined)
      throw new Error("Catalogue contains an orphan dish.");
    counts.set(restaurant_id, count + 1);
  }

  if ([...counts.values()].some((count) => count !== 25)) {
    throw new Error("Each restaurant must have 25 dishes in the v1 catalogue.");
  }

  if (
    new Set(restaurants.map(({ city }) => city)).size !==
      catalogueCities.length ||
    restaurants.filter(({ is_open }) => !is_open).length !== 9 ||
    new Set(dishes.flatMap(({ allergens }) => allergens)).size !==
      catalogueAllergens.length
  ) {
    throw new Error(
      "The v1 city, closure or allergen coverage does not match.",
    );
  }

  return {
    restaurants,
    dishes: dishes.map(({ price, ...dish }) => ({
      ...dish,
      price_paise: price * 100,
    })),
  };
}

export type Catalogue = ReturnType<typeof parseCatalogue>;
