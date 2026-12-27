import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { dishes, restaurants } from "../src/lib/db/catalogue";
import {
  catalogueAllergens,
  type Catalogue,
} from "../src/lib/validators/catalogue";

export class CatalogueValidationError extends Error {}

export async function seedCatalogue<T extends PgQueryResultHKT>(
  db: PgDatabase<T>,
  catalogue: Catalogue,
) {
  await db.transaction(async (tx) => {
    await tx
      .insert(restaurants)
      .values(catalogue.restaurants)
      .onConflictDoNothing();
    for (let offset = 0; offset < catalogue.dishes.length; offset += 250) {
      await tx
        .insert(dishes)
        .values(catalogue.dishes.slice(offset, offset + 250))
        .onConflictDoNothing();
    }
  });
}

export async function validateDatabaseCatalogue<T extends PgQueryResultHKT>(
  db: PgDatabase<T>,
  expected: Catalogue,
) {
  const [restaurantRows, dishRows] = await db.transaction(
    async (tx) => {
      const restaurantRows = await tx
        .select({ id: restaurants.id })
        .from(restaurants);
      const dishRows = await tx
        .select({
          id: dishes.id,
          restaurantId: dishes.restaurant_id,
          allergens: dishes.allergens,
        })
        .from(dishes);
      return [restaurantRows, dishRows] as const;
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );

  const restaurantIds = new Set(restaurantRows.map(({ id }) => id));
  const expectedDishes = new Map(
    expected.dishes.map(({ id, restaurant_id }) => [id, restaurant_id]),
  );
  if (
    restaurantRows.length !== expected.restaurants.length ||
    expected.restaurants.some(({ id }) => !restaurantIds.has(id))
  ) {
    throw new CatalogueValidationError(
      "Restaurant count or IDs do not match the original catalogue.",
    );
  }
  if (dishRows.length !== expected.dishes.length) {
    throw new CatalogueValidationError(
      "Dish count does not match the original catalogue.",
    );
  }

  const counts = new Map<string, number>();
  const observedAllergens = new Set<string>();
  for (const row of dishRows) {
    if (
      !restaurantIds.has(row.restaurantId) ||
      expectedDishes.get(row.id) !== row.restaurantId
    ) {
      throw new CatalogueValidationError(
        "An original dish ID or its restaurant assignment does not match.",
      );
    }
    counts.set(row.restaurantId, (counts.get(row.restaurantId) ?? 0) + 1);
    row.allergens.forEach((allergen) => observedAllergens.add(allergen));
  }
  if ([...restaurantIds].some((id) => counts.get(id) !== 25)) {
    throw new CatalogueValidationError(
      "Each restaurant must have exactly 25 dishes.",
    );
  }
  if (
    observedAllergens.size !== catalogueAllergens.length ||
    catalogueAllergens.some((allergen) => !observedAllergens.has(allergen))
  ) {
    throw new CatalogueValidationError(
      "The database allergen categories do not match the original catalogue.",
    );
  }
  return {
    restaurants: restaurantRows.length,
    dishes: dishRows.length,
    dishesPerRestaurant: 25,
    originalIdsAndAssignments: true,
    allergenCategories: observedAllergens.size,
  };
}
