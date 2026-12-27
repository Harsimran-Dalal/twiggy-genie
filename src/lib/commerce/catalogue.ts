import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import type { AuthDatabase } from "@/lib/auth/database";
import { carts, dishes, restaurants, userProfiles } from "@/lib/db/schema";
import { dishMatches, normalizeFood } from "@/lib/catalogue/food-taxonomy";
import { restaurantDisplayName } from "@/lib/catalogue/restaurant-branding";
import {
  matchesRestaurant,
  resolveSearch,
} from "@/lib/catalogue/search-intent";
import { restaurantImage } from "@/lib/catalogue/restaurant-images";
import { ApiError } from "@/lib/errors";
import {
  allowedByLimit,
  budgetIssue,
  combineRestrictions,
  dishIssue,
  unrestricted,
  withProfile,
} from "@/lib/guardrails/commerce";
import type { Restrictions } from "@/lib/guardrails/commerce";
import type { SearchInput } from "@/lib/validators/commerce";
import { catalogueAllergens } from "@/lib/validators/catalogue";
import { diet, toPaise } from "@/lib/validators/food";
import { deliveryEstimate, speedFromEnvironment } from "./eta";

export type CommerceDatabase = AuthDatabase;
export type ReadDatabase = Pick<CommerceDatabase, "select">;
export type Profile = typeof userProfiles.$inferSelect;
export type Actor = { userId: string };

const storedRestrictions = z.strictObject({
  diet,
  excludedAllergens: z.array(z.enum(catalogueAllergens)),
  hardBudget: z
    .strictObject({
      paise: z.int().min(0).max(2_147_483_647),
      comparison: z.enum(["under", "at_most"]),
    })
    .nullable(),
});

export function readRestrictions(
  value: Restrictions | undefined,
): Restrictions {
  return value === undefined ? unrestricted : storedRestrictions.parse(value);
}

const restaurantColumns = {
  id: restaurants.id,
  name: restaurants.name,
  city: restaurants.city,
  cuisine: restaurants.cuisine,
  lat: restaurants.lat,
  lng: restaurants.lng,
  rating: restaurants.rating,
  open_hours: restaurants.open_hours,
  is_open: restaurants.is_open,
  price_band: restaurants.price_band,
};

const dishColumns = {
  id: dishes.id,
  restaurant_id: dishes.restaurant_id,
  name: dishes.name,
  veg_type: dishes.veg_type,
  jain_friendly: dishes.jain_friendly,
  spice_level: dishes.spice_level,
  allergens: dishes.allergens,
  price_paise: dishes.price_paise,
  prep_minutes: dishes.prep_minutes,
  rating: dishes.rating,
};

export function catalogueRows(db: ReadDatabase) {
  return db
    .select({ restaurant: restaurantColumns, dish: dishColumns })
    .from(dishes)
    .innerJoin(restaurants, eq(restaurants.id, dishes.restaurant_id));
}

type CatalogueRow = Awaited<ReturnType<typeof catalogueRows>>[number];
export type CatalogueDish = CatalogueRow["dish"];
export type CatalogueRestaurant = CatalogueRow["restaurant"];

export async function getProfile(db: ReadDatabase, actor: Actor, lock = false) {
  const query = db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.user_id, actor.userId));
  const [profile] = await (lock ? query.for("share") : query);
  if (!profile)
    throw new ApiError("PROFILE_REQUIRED", 409, "Set up your profile first.");
  return profile;
}

export function restaurantInfo(row: CatalogueRestaurant) {
  return {
    restaurant_id: row.id,
    name: row.name,
    original_name: row.name,
    display_name: restaurantDisplayName(row.id, row.name),
    city: row.city,
    cuisine: row.cuisine,
    rating: row.rating,
    open_hours: row.open_hours,
    is_open: row.is_open,
    price_band: row.price_band,
  };
}

export function dishInfo(
  row: CatalogueRow,
  profile: Pick<Profile, "latitude" | "longitude">,
  speed: number,
  baseEstimate?: ReturnType<typeof deliveryEstimate>,
) {
  const dish = row.dish;
  return {
    dish_id: dish.id,
    restaurant_id: dish.restaurant_id,
    name: dish.name,
    veg_type: dish.veg_type,
    jain_friendly: dish.jain_friendly,
    spice_level: dish.spice_level,
    allergens: dish.allergens,
    price_inr: dish.price_paise / 100,
    prep_minutes: dish.prep_minutes,
    rating: dish.rating,
    ...(baseEstimate
      ? {
          distance_km: baseEstimate.distance_km,
          eta_minutes:
            baseEstimate.eta_minutes === null
              ? null
              : baseEstimate.eta_minutes + dish.prep_minutes,
        }
      : deliveryEstimate(row.restaurant, profile, dish.prep_minutes, speed)),
  };
}

export type DishInfo = ReturnType<typeof dishInfo>;

const key = normalizeFood;
const matchesText = (value: string, query: string | undefined) =>
  query === undefined || key(value).includes(key(query));

function matchesFilter(
  row: CatalogueRow,
  filters: SearchInput,
  rating: number,
) {
  const { restaurant, dish } = row;
  const availability = filters.availability ?? "open";
  return (
    (availability === "any" ||
      restaurant.is_open === (availability === "open")) &&
    matchesText(restaurant.cuisine, filters.cuisine) &&
    (filters.restaurant_name === undefined ||
      matchesRestaurant(
        restaurant.name,
        restaurantDisplayName(restaurant.id, restaurant.name),
        filters.restaurant_name,
      )) &&
    (filters.dish_name === undefined ||
      dishMatches(dish.name, filters.dish_name)) &&
    (filters.dish_id === undefined || filters.dish_id === dish.id) &&
    (filters.vegetarian === undefined ||
      (dish.veg_type === "veg") === filters.vegetarian) &&
    (filters.jain_friendly === undefined ||
      dish.jain_friendly === filters.jain_friendly) &&
    (filters.spice_level === undefined ||
      dish.spice_level === filters.spice_level) &&
    (filters.max_spice_level === undefined ||
      dish.spice_level <= filters.max_spice_level) &&
    (filters.min_spice_level === undefined ||
      dish.spice_level >= filters.min_spice_level) &&
    (filters.max_price === undefined ||
      allowedByLimit(dish.price_paise, {
        paise: toPaise(filters.max_price),
        comparison: filters.price_comparison ?? "at_most",
      })) &&
    (filters.min_rating === undefined || rating >= filters.min_rating)
  );
}

async function readSearchAccount(db: ReadDatabase, actor: Actor) {
  const [row] = await db
    .select({ profile: userProfiles, restriction: carts.restrictions })
    .from(userProfiles)
    .leftJoin(carts, eq(carts.user_id, userProfiles.user_id))
    .where(eq(userProfiles.user_id, actor.userId));
  if (!row)
    throw new ApiError("PROFILE_REQUIRED", 409, "Set up your profile first.");
  return {
    profile: row.profile,
    restriction: readRestrictions(row.restriction ?? undefined),
  };
}
type SearchAccount = Awaited<ReturnType<typeof readSearchAccount>>;
function searchContext(
  { profile, restriction }: SearchAccount,
  filters: SearchInput,
) {
  if (filters.city && profile.city !== filters.city) {
    throw new ApiError(
      "CITY_MISMATCH",
      422,
      "Select your delivery city in your profile before searching there.",
    );
  }
  if (
    filters.max_delivery_eta !== undefined &&
    (profile.latitude === null || profile.longitude === null)
  ) {
    throw new ApiError(
      "LOCATION_REQUIRED",
      422,
      "Set delivery coordinates to filter by ETA.",
    );
  }
  return {
    profile,
    restrictions: withProfile(
      combineRestrictions(restriction, filters),
      profile,
    ),
    speed: speedFromEnvironment(),
  };
}

function effectiveFilters(filters: SearchInput, rows: CatalogueRow[]) {
  if (!filters.query) return filters;
  const names = new Map(
    rows.map(({ restaurant: r }) => [
      r.id,
      {
        id: r.id,
        name: r.name,
        display_name: restaurantDisplayName(r.id, r.name),
      },
    ]),
  );
  return resolveSearch(filters, [...names.values()]);
}

function loadSearchRows(
  db: ReadDatabase,
  profile: Profile,
  restaurantId?: string,
  dishId?: string,
) {
  return catalogueRows(db)
    .where(
      and(
        eq(restaurants.city, profile.city),
        restaurantId ? eq(restaurants.id, restaurantId) : undefined,
        dishId ? eq(dishes.id, dishId) : undefined,
      ),
    )
    .orderBy(restaurants.id, dishes.id);
}
function eligibleRows(
  rows: CatalogueRow[],
  context: ReturnType<typeof searchContext>,
  filters: SearchInput,
  ratingScope: "restaurant" | "dish",
  baseline?: Map<string, number>,
  onOverDefault?: (total: number) => void,
) {
  const { profile, restrictions, speed } = context;
  const eligible = [];
  const distances = new Map<string, ReturnType<typeof deliveryEstimate>>();
  for (const row of rows) {
    if (dishIssue(row.dish, restrictions)) continue;
    const total = row.dish.price_paise * (filters.quantity ?? 1);
    const issue = budgetIssue(total, profile.budget_paise, restrictions);
    if (issue && !(onOverDefault && issue === "DEFAULT_BUDGET_EXCEEDED"))
      continue;
    if (!issue && baseline)
      baseline.set(
        row.restaurant.id,
        (baseline.get(row.restaurant.id) ?? 0) + 1,
      );
    if (!matchesFilter(row, filters, row[ratingScope].rating)) continue;
    let base = distances.get(row.restaurant.id);
    if (!base) {
      base = deliveryEstimate(row.restaurant, profile, 0, speed);
      distances.set(row.restaurant.id, base);
    }
    const info = dishInfo(row, profile, speed, base);
    if (
      filters.max_delivery_eta !== undefined &&
      (info.eta_minutes === null || info.eta_minutes > filters.max_delivery_eta)
    )
      continue;
    if (issue) {
      onOverDefault?.(total);
      continue;
    }
    eligible.push({ restaurant: row.restaurant, info });
  }
  return eligible;
}

function paginate<T>(rows: T[], filters: SearchInput) {
  const offset = filters.offset ?? 0;
  const limit = filters.limit ?? 12;
  return {
    total: rows.length,
    offset,
    limit,
    rows: rows.slice(offset, offset + limit),
  };
}

export function summarizeRestaurant<
  T extends ReturnType<typeof restaurantInfo>,
>(
  restaurant: T,
  matching: DishInfo[],
  eligible = matching.length,
  reason: "dish" | "cuisine" | "restaurant" | "all" | "combined" = "all",
  position = 0,
) {
  const prices = matching.map((d) => d.price_inr),
    etas = matching.flatMap((d) =>
      d.eta_minutes === null ? [] : [d.eta_minutes],
    );
  return {
    ...restaurant,
    matching_dishes: matching,
    matching_dish_count: matching.length,
    eligible_dish_count: eligible,
    minimum_matching_price: prices.length ? Math.min(...prices) : null,
    minimum_matching_eta: etas.length ? Math.min(...etas) : null,
    ...restaurantImage(matching, restaurant.cuisine, false, position),
    match_reason: reason,
  };
}

function restaurantsFromRows(
  account: SearchAccount,
  source: CatalogueRow[],
  input: SearchInput,
) {
  const filters = effectiveFilters(input, source);
  const context = searchContext(account, filters);
  const baseline = new Map<string, number>();
  let overDefault = Infinity;
  const rows = eligibleRows(
    source,
    context,
    filters,
    "restaurant",
    baseline,
    (filters.quantity ?? 1) > 1
      ? (total) => {
          overDefault = Math.min(overDefault, total);
        }
      : undefined,
  );
  const reasons = [
    (filters.dish_name || filters.dish_id) && "dish",
    filters.cuisine && "cuisine",
    filters.restaurant_name && "restaurant",
  ].filter(Boolean);
  const reason =
    reasons.length > 1
      ? "combined"
      : ((reasons[0] ?? "all") as "all" | "dish" | "cuisine" | "restaurant");
  const groups = new Map<
    string,
    ReturnType<typeof restaurantInfo> & { matching_dishes: DishInfo[] }
  >();
  for (const row of rows) {
    const group = groups.get(row.restaurant.id);
    if (group) group.matching_dishes.push(row.info);
    else
      groups.set(row.restaurant.id, {
        ...restaurantInfo(row.restaurant),
        matching_dishes: [row.info],
      });
  }
  const results = paginate(
    [...groups.values()].sort(
      (left, right) =>
        right.rating - left.rating ||
        left.restaurant_id.localeCompare(right.restaurant_id),
    ),
    filters,
  );
  return {
    currency: "INR" as const,
    total: results.total,
    offset: results.offset,
    limit: results.limit,
    ...(Number.isFinite(overDefault)
      ? { minimum_over_default_total_inr: overDefault / 100 }
      : {}),
    restaurants: results.rows.map(({ matching_dishes, ...restaurant }, index) =>
      summarizeRestaurant(
        restaurant,
        matching_dishes,
        baseline.get(restaurant.restaurant_id),
        reason,
        index + results.offset,
      ),
    ),
  };
}

export async function searchRestaurants(
  db: ReadDatabase,
  actor: Actor,
  filters: SearchInput,
) {
  const account = await readSearchAccount(db, actor);
  return restaurantsFromRows(
    account,
    await loadSearchRows(db, account.profile),
    filters,
  );
}

// Discovery uses the same authenticated snapshot for categories and search results.
export async function browseRestaurants(
  db: ReadDatabase,
  actor: Actor,
  buildFilters: (hasLocation: boolean) => SearchInput,
) {
  const account = await readSearchAccount(db, actor);
  const { profile } = account;
  const hasLocation = profile.latitude !== null && profile.longitude !== null;
  const source = await loadSearchRows(db, profile);
  const filters = buildFilters(hasLocation);
  const baseline = restaurantsFromRows(account, source, { limit: 50 });
  const isDefault =
    filters.availability === "open" &&
    Object.entries(filters).every(
      ([key, value]) =>
        ["availability", "limit", "search_mode"].includes(key) ||
        value === undefined,
    );
  try {
    const matches = isDefault
      ? baseline
      : restaurantsFromRows(account, source, filters);
    return {
      profile,
      hasLocation,
      places: matches.restaurants,
      categoryPlaces: baseline.restaurants,
      error: undefined,
    };
  } catch (error) {
    if (
      !(error instanceof ApiError) ||
      !["INVALID_SEARCH", "LOCATION_REQUIRED"].includes(error.code)
    )
      throw error;
    return {
      profile,
      hasLocation,
      places: [],
      categoryPlaces: baseline.restaurants,
      error: error.message,
    };
  }
}

export async function searchDishes(
  db: ReadDatabase,
  actor: Actor,
  filters: SearchInput,
) {
  const account = await readSearchAccount(db, actor);
  const source = await loadSearchRows(
    db,
    account.profile,
    undefined,
    filters.query ? undefined : filters.dish_id,
  );
  filters = effectiveFilters(filters, source);
  const rows = eligibleRows(
    source,
    searchContext(account, filters),
    filters,
    "dish",
  );
  const results = paginate(
    rows
      .map(({ info }) => info)
      .sort(
        (left, right) =>
          right.rating - left.rating ||
          left.dish_id.localeCompare(right.dish_id),
      ),
    filters,
  );
  return {
    currency: "INR" as const,
    total: results.total,
    offset: results.offset,
    limit: results.limit,
    dishes: results.rows,
  };
}

async function restaurantForCity(db: ReadDatabase, city: string, id: string) {
  const [row] = await db
    .select(restaurantColumns)
    .from(restaurants)
    .where(and(eq(restaurants.id, id), eq(restaurants.city, city)));
  if (!row)
    throw new ApiError(
      "RESTAURANT_NOT_FOUND",
      404,
      "Restaurant not found in your delivery city.",
    );
  return row;
}

export async function restaurantDetails(
  db: ReadDatabase,
  actor: Actor,
  id: string,
) {
  const profile = await getProfile(db, actor);
  return restaurantInfo(await restaurantForCity(db, profile.city, id));
}

async function menuFromAccount(
  db: ReadDatabase,
  account: SearchAccount,
  id: string,
  input: SearchInput,
  allowClosed: boolean,
) {
  const { profile } = account;
  const [restaurant, source] = await Promise.all([
    restaurantForCity(db, profile.city, id),
    loadSearchRows(db, profile, id),
  ]);
  if (!restaurant.is_open && !allowClosed)
    throw new ApiError("RESTAURANT_CLOSED", 409, "This restaurant is closed.");
  const filters = effectiveFilters(input, source);
  const rows = restaurant.is_open
    ? eligibleRows(source, searchContext(account, filters), filters, "dish")
    : [];
  const results = paginate(
    rows.map(({ info }) => info),
    filters,
  );
  return {
    currency: "INR" as const,
    restaurant: restaurantInfo(restaurant),
    total: results.total,
    offset: results.offset,
    limit: results.limit,
    dishes: results.rows,
  };
}
export async function getMenu(
  db: ReadDatabase,
  actor: Actor,
  id: string,
  filters: SearchInput,
) {
  return menuFromAccount(
    db,
    await readSearchAccount(db, actor),
    id,
    filters,
    false,
  );
}
export async function browseMenu(
  db: ReadDatabase,
  actor: Actor,
  id: string,
  filters: (hasLocation: boolean) => SearchInput,
) {
  const account = await readSearchAccount(db, actor);
  const hasLocation =
    account.profile.latitude !== null && account.profile.longitude !== null;
  return {
    menu: await menuFromAccount(db, account, id, filters(hasLocation), true),
    hasLocation,
  };
}

export function eligibleForCart(
  row: CatalogueRow,
  profile: Profile,
  restrictions: Restrictions,
) {
  if (row.restaurant.city !== profile.city) return "CITY_MISMATCH" as const;
  if (!row.restaurant.is_open) return "RESTAURANT_CLOSED" as const;
  return dishIssue(row.dish, restrictions);
}

export async function suggestAlternatives(
  db: ReadDatabase,
  profile: Profile,
  restrictions: Restrictions,
  basePaise: number,
  quantity: number,
  restaurantId: string | undefined,
  excludedDishIds: ReadonlySet<string>,
) {
  const rows = await catalogueRows(db)
    .where(
      and(
        eq(restaurants.city, profile.city),
        eq(restaurants.is_open, true),
        restaurantId ? eq(restaurants.id, restaurantId) : undefined,
      ),
    )
    .orderBy(dishes.price_paise, dishes.id);
  const speed = speedFromEnvironment();
  return rows
    .filter(
      (row) =>
        !excludedDishIds.has(row.dish.id) &&
        !eligibleForCart(row, profile, restrictions) &&
        !budgetIssue(
          basePaise + row.dish.price_paise * quantity,
          profile.budget_paise,
          restrictions,
        ),
    )
    .slice(0, 3)
    .map((row) => dishInfo(row, profile, speed));
}
