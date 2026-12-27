import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  unique,
} from "drizzle-orm/pg-core";
import { instant } from "./columns";

export const dietCategory = pgEnum("dish_diet_category", [
  "veg",
  "egg",
  "nonveg",
]);

export const restaurants = pgTable(
  "restaurants",
  {
    id: text().primaryKey(),
    name: text().notNull(),
    city: text().notNull(),
    cuisine: text().notNull(),
    lat: doublePrecision().notNull(),
    lng: doublePrecision().notNull(),
    rating: doublePrecision().notNull(),
    open_hours: text().notNull(),
    is_open: boolean().notNull(),
    price_band: integer().notNull(),
    created_at: instant().defaultNow().notNull(),
    updated_at: instant().defaultNow().notNull(),
  },
  (table) => [
    index("restaurants_city_idx").on(table.city),
    check("restaurants_lat_range", sql`${table.lat} between -90 and 90`),
    check("restaurants_lng_range", sql`${table.lng} between -180 and 180`),
    check("restaurants_rating_range", sql`${table.rating} between 0 and 5`),
    check(
      "restaurants_price_band_range",
      sql`${table.price_band} between 1 and 4`,
    ),
  ],
);

export const dishes = pgTable(
  "dishes",
  {
    id: text().primaryKey(),
    restaurant_id: text()
      .notNull()
      .references(() => restaurants.id),
    name: text().notNull(),
    veg_type: dietCategory().notNull(),
    jain_friendly: boolean().notNull(),
    spice_level: integer().notNull(),
    allergens: text().array().notNull(),
    price_paise: integer().notNull(),
    prep_minutes: integer().notNull(),
    rating: doublePrecision().notNull(),
    created_at: instant().defaultNow().notNull(),
    updated_at: instant().defaultNow().notNull(),
  },
  (table) => [
    index("dishes_restaurant_idx").on(table.restaurant_id),
    unique("dishes_id_restaurant_key").on(table.id, table.restaurant_id),
    check("dishes_spice_range", sql`${table.spice_level} between 0 and 5`),
    check("dishes_rating_range", sql`${table.rating} between 0 and 5`),
    check("dishes_positive_price", sql`${table.price_paise} > 0`),
    check("dishes_positive_prep", sql`${table.prep_minutes} > 0`),
    check(
      "dishes_supported_allergens",
      sql`${table.allergens} <@ ARRAY['gluten', 'tree_nut', 'peanut', 'soy', 'dairy', 'egg', 'shellfish']::text[]
        AND array_position(${table.allergens}, NULL) IS NULL`,
    ),
  ],
);
