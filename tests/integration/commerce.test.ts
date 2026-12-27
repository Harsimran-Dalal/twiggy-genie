import { family, photo } from "@/lib/images/food-images";
import { restaurantDisplayName } from "@/lib/catalogue/restaurant-branding";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { readCatalogue, readDatasetJson } from "../../scripts/catalogue-source";
import { seedCatalogue } from "../../scripts/catalogue-db";
import * as schema from "@/lib/db/schema";
import { issueEvaluationToken, signup } from "@/lib/auth/accounts";
import {
  authenticateBearer,
  opaqueToken,
  tokenDigest,
} from "@/lib/auth/credentials";
import {
  getMenu,
  restaurantDetails,
  searchDishes,
  searchRestaurants,
} from "@/lib/commerce/catalogue";
import { editCart, viewCart } from "@/lib/commerce/cart";
import { deliveryEstimate } from "@/lib/commerce/eta";
import { handleCommerceRequest } from "@/lib/commerce/http";
import { handleOrderRequest } from "@/lib/commerce/order-http";
import {
  cancelOrder,
  placeOrder,
  previewOrder,
  trackOrder,
} from "@/lib/commerce/orders";
import { evalTokenInput, signupInput } from "@/lib/validators/auth";
import { cartInput, searchInput } from "@/lib/validators/commerce";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ getDatabase: () => db }));

const pg = new PGlite();
const db = drizzle(pg, { schema });
let catalogue: Awaited<ReturnType<typeof readCatalogue>>;
const origin = "https://twiggy.test";

beforeAll(async () => {
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("DELIVERY_SPEED_KMH", "20");
  catalogue = await readCatalogue();
  await migrate(db, { migrationsFolder: "./drizzle" });
  await seedCatalogue(drizzle(pg), catalogue);
}, 30_000);

afterAll(async () => {
  await pg.close();
  vi.unstubAllEnvs();
});

async function customer(overrides: Record<string, unknown> = {}) {
  const input = evalTokenInput.parse({
    diet: "veg",
    allergens: [],
    city: "Bengaluru",
    budget: 5000,
    ...overrides,
  });
  const token = await issueEvaluationToken(db, input);
  const principal = await authenticateBearer(
    db,
    new Headers({ Authorization: `Bearer ${token}` }),
  );
  return { ...principal!, token };
}

const edit = (actor: { userId: string }, args: unknown) =>
  editCart(db, actor, cartInput.parse(args));

it.each(["peanut", "shellfish", "egg", "dairy"] as const)(
  "blocks %s at cart insertion and keeps the cart empty",
  async (allergen) => {
    const restaurants = new Map(
      catalogue.restaurants.filter((r) => r.is_open).map((r) => [r.id, r]),
    );
    const dish = catalogue.dishes.find(
      (d) => restaurants.has(d.restaurant_id) && d.allergens.includes(allergen),
    );
    expect(dish).toBeDefined();
    const diner = await customer({
      diet: "nonveg",
      allergens: [allergen],
      city: restaurants.get(dish!.restaurant_id)!.city,
    });
    await expect(
      edit(diner, { dish_id: dish!.id, quantity: 1 }),
    ).rejects.toMatchObject({ code: "ALLERGEN_CONFLICT" });
    expect((await viewCart(db, diner)).items).toEqual([]);
  },
);

it("blocks chicken for a vegetarian diner", async () => {
  const restaurantIds = new Set(
    catalogue.restaurants
      .filter((r) => r.city === "Bengaluru" && r.is_open)
      .map((r) => r.id),
  );
  const dish = catalogue.dishes.find(
    (d) =>
      restaurantIds.has(d.restaurant_id) &&
      /chicken/i.test(d.name) &&
      d.veg_type === "nonveg",
  );
  expect(dish).toBeDefined();
  const diner = await customer();
  await expect(
    edit(diner, { dish_id: dish!.id, quantity: 1 }),
  ).rejects.toMatchObject({ code: "DIET_CONFLICT" });
  expect((await viewCart(db, diner)).items).toEqual([]);
});

it("finds R001 and D0001 with all filters on one dish and enforces Jain and ETA restrictions", async () => {
  const veg = await customer();
  const jain = await customer({ diet: "jain" });
  const restaurant = catalogue.restaurants.find(({ id }) => id === "R001")!;
  const dish = catalogue.dishes.find(({ id }) => id === "D0001")!;
  const query = searchInput.parse({
    restaurant_name: restaurant.name,
    dish_name: dish.name,
    cuisine: restaurant.cuisine,
    city: restaurant.city,
    vegetarian: true,
    spice_level: dish.spice_level,
    min_rating: restaurant.rating,
    max_price: dish.price_paise / 100,
    availability: "open",
  });
  const result = await searchRestaurants(db, veg, query);
  const match = result.restaurants.find(
    ({ restaurant_id }) => restaurant_id === "R001",
  );
  expect(match?.matching_dishes.map(({ dish_id }) => dish_id)).toContain(
    "D0001",
  );
  const first = match!.matching_dishes.find(
    ({ dish_id }) => dish_id === "D0001",
  )!;
  expect(first.eta_minutes).toBeGreaterThan(0);
  expect(
    (
      await searchRestaurants(db, veg, {
        ...query,
        max_delivery_eta: first.eta_minutes! - 1,
      })
    ).restaurants
      .flatMap(({ matching_dishes }) => matching_dishes)
      .some(({ dish_id }) => dish_id === "D0001"),
  ).toBe(false);
  expect(
    (await getMenu(db, veg, "R001", { limit: 50 })).dishes.some(
      ({ dish_id }) => dish_id === "D0001",
    ),
  ).toBe(true);
  expect(
    (await getMenu(db, jain, "R001", { limit: 50 })).dishes.some(
      ({ dish_id }) => dish_id === "D0001",
    ),
  ).toBe(false);
  await expect(
    edit(jain, { dish_id: "D0001", quantity: 1 }),
  ).rejects.toMatchObject({ code: "DIET_CONFLICT" });
});

it("keeps real R007 and R023 descriptions out of catalogue responses and leaves ranking and address deterministic", async () => {
  const original = (await readDatasetJson("restaurants.json")) as {
    id: string;
    description: string;
    city: string;
  }[];
  for (const id of ["R007", "R023"]) {
    const source = original.find((row) => row.id === id)!;
    expect(source.description.length).toBeGreaterThan(0);
    const actor = await customer({ city: source.city, diet: "nonveg" });
    const detail = await restaurantDetails(db, actor, id);
    const filtered = await searchRestaurants(db, actor, {
      restaurant_name: detail.name,
      limit: 50,
    });
    const menu = await getMenu(db, actor, id, { limit: 50 });
    expect(
      filtered.restaurants.some(({ restaurant_id }) => restaurant_id === id),
    ).toBe(true);
    expect(
      JSON.stringify([detail, filtered, menu]).includes(source.description),
    ).toBe(false);
    expect(detail).not.toHaveProperty("description");
    const full = await searchRestaurants(db, actor, { limit: 50 });
    const rankings = full.restaurants.map(({ rating, restaurant_id }) => ({
      rating,
      restaurant_id,
    }));
    expect(rankings).toEqual(
      [...rankings].sort(
        (a, b) =>
          b.rating - a.rating || a.restaurant_id.localeCompare(b.restaurant_id),
      ),
    );
    const [profile] = await db
      .select({ address: schema.userProfiles.address })
      .from(schema.userProfiles)
      .where(eq(schema.userProfiles.user_id, actor.userId));
    expect(profile.address).toBe(`Simulator delivery point, ${source.city}`);
  }
});

it("supports explicit closed availability while refusing closed and out-of-city orders", async () => {
  const closed = catalogue.restaurants.find(({ is_open }) => !is_open)!;
  const actor = await customer({
    city: closed.city,
    diet: "nonveg",
    budget: 10_000,
  });
  const dish = catalogue.dishes.find(
    ({ restaurant_id }) => restaurant_id === closed.id,
  )!;
  const defaultResults = await searchRestaurants(db, actor, {
    restaurant_name: closed.name,
    limit: 50,
  });
  const closedResults = await searchRestaurants(db, actor, {
    restaurant_name: closed.name,
    availability: "closed",
    limit: 50,
  });
  expect(
    defaultResults.restaurants.some(
      ({ restaurant_id }) => restaurant_id === closed.id,
    ),
  ).toBe(false);
  expect(
    closedResults.restaurants.find(
      ({ restaurant_id }) => restaurant_id === closed.id,
    )?.is_open,
  ).toBe(false);
  await expect(getMenu(db, actor, closed.id, {})).rejects.toMatchObject({
    code: "RESTAURANT_CLOSED",
  });
  await expect(
    edit(actor, { dish_id: dish.id, quantity: 1 }),
  ).rejects.toMatchObject({ code: "RESTAURANT_CLOSED" });
  const elsewhere = catalogue.restaurants.find(
    ({ city, is_open }) => city !== closed.city && is_open,
  )!;
  const foreignDish = catalogue.dishes.find(
    ({ restaurant_id }) => restaurant_id === elsewhere.id,
  )!;
  await expect(
    searchRestaurants(db, actor, searchInput.parse({ city: elsewhere.city })),
  ).rejects.toMatchObject({ code: "CITY_MISMATCH" });
  await expect(
    edit(actor, { dish_id: foreignDish.id, quantity: 1 }),
  ).rejects.toMatchObject({ code: "CITY_MISMATCH" });
  await expect(
    edit(actor, { dish_id: "D9999", quantity: 1 }),
  ).rejects.toMatchObject({ code: "DISH_NOT_FOUND" });
});

it("excludes allergens from suggestions and respects strict and inclusive dish price boundaries", async () => {
  const target = catalogue.dishes.find(
    (dish) =>
      dish.allergens.includes("peanut") &&
      catalogue.restaurants.some(
        ({ id, is_open }) => dish.restaurant_id === id && is_open,
      ),
  )!;
  const restaurant = catalogue.restaurants.find(
    ({ id }) => id === target.restaurant_id,
  )!;
  const actor = await customer({
    city: restaurant.city,
    diet: "nonveg",
    allergens: ["groundnuts"],
  });
  const found = await searchDishes(db, actor, {
    dish_name: target.name,
    limit: 50,
  });
  expect(found.dishes.some(({ dish_id }) => dish_id === target.id)).toBe(false);
  try {
    await edit(actor, { dish_id: target.id, quantity: 1 });
    throw new Error("An allergen conflict unexpectedly succeeded.");
  } catch (error) {
    expect(error).toMatchObject({ code: "ALLERGEN_CONFLICT" });
    const alternatives = (error as { alternatives: { allergens: string[] }[] })
      .alternatives;
    expect(alternatives.length).toBeGreaterThan(0);
    expect(
      alternatives.every(({ allergens }) => !allergens.includes("peanut")),
    ).toBe(true);
  }
  const noExclusions = await customer({
    city: restaurant.city,
    diet: "nonveg",
  });
  const filters = {
    dish_name: target.name,
    max_price: target.price_paise / 100,
    limit: 50,
  };
  expect(
    (
      await searchDishes(db, noExclusions, {
        ...filters,
        price_comparison: "at_most",
      })
    ).dishes.some(({ dish_id }) => dish_id === target.id),
  ).toBe(true);
  expect(
    (
      await searchDishes(db, noExclusions, {
        ...filters,
        price_comparison: "under",
      })
    ).dishes.some(({ dish_id }) => dish_id === target.id),
  ).toBe(false);
});

it("persists edits atomically, uses parallel prep and isolates carts by owner", async () => {
  const actor = await customer({ diet: "nonveg" });
  const other = await customer();
  const original = catalogue.dishes.find(({ id }) => id === "D0001")!;
  const replacement = catalogue.dishes.find(
    ({ id, restaurant_id }) =>
      id !== original.id && restaurant_id === original.restaurant_id,
  )!;
  const outside = catalogue.restaurants.find(
    ({ id, city, is_open }) =>
      id !== original.restaurant_id && city === "Bengaluru" && is_open,
  )!;
  const incompatible = catalogue.dishes.find(
    ({ restaurant_id }) => restaurant_id === outside.id,
  )!;

  await edit(actor, { dish_id: original.id, quantity: 1 });
  await edit(actor, { dish_id: original.id, quantity: 2 });
  await edit(actor, { operation: "set", dish_id: original.id, quantity: 2 });
  const twoLines = await edit(actor, { dish_id: replacement.id, quantity: 1 });
  const restaurant = catalogue.restaurants.find(
    ({ id }) => id === original.restaurant_id,
  )!;
  const [profile] = await db
    .select()
    .from(schema.userProfiles)
    .where(eq(schema.userProfiles.user_id, actor.userId));
  expect(twoLines.total_inr).toBe(
    (original.price_paise * 2 + replacement.price_paise) / 100,
  );
  expect(twoLines.eta_minutes).toBe(
    deliveryEstimate(
      restaurant,
      profile,
      Math.max(original.prep_minutes, replacement.prep_minutes),
      20,
    ).eta_minutes,
  );
  await expect(
    edit(actor, {
      operation: "swap",
      dish_id: original.id,
      replacement_dish_id: incompatible.id,
    }),
  ).rejects.toMatchObject({ code: "MIXED_RESTAURANTS" });
  expect(await viewCart(db, actor)).toEqual(twoLines);
  expect((await viewCart(db, other)).items).toEqual([]);
  const swapped = await edit(actor, {
    operation: "swap",
    dish_id: original.id,
    replacement_dish_id: replacement.id,
  });
  expect(swapped.items).toMatchObject([
    { dish_id: replacement.id, quantity: 3 },
  ]);
  expect(
    (await edit(actor, { operation: "remove", dish_id: replacement.id })).items,
  ).toEqual([]);
  await edit(actor, { dish_id: original.id, quantity: 1 });
  expect((await edit(actor, { operation: "clear" })).total_inr).toBe(0);
});

it("retains cart constraints, enforces both budget caps, and allows removing unsafe lines", async () => {
  const actor = await customer({ budget: 600 });
  await edit(actor, {
    dish_id: "D0001",
    quantity: 1,
    budget: { amount: 343, comparison: "at_most" },
  });
  await expect(
    edit(actor, {
      dish_id: "D0001",
      quantity: 1,
      budget: { amount: 900, comparison: "at_most" },
    }),
  ).rejects.toMatchObject({ code: "HARD_BUDGET_EXCEEDED" });
  await edit(actor, { operation: "clear" });
  expect((await viewCart(db, actor)).hard_budget).toEqual({
    amount: 343,
    comparison: "at_most",
  });
  const strict = await customer({ budget: 400 });
  await expect(
    edit(strict, { dish_id: "D0001", quantity: 2 }),
  ).rejects.toMatchObject({ code: "DEFAULT_BUDGET_EXCEEDED" });
  await edit(strict, { dish_id: "D0001", quantity: 1 });
  await expect(
    edit(strict, {
      operation: "set",
      dish_id: "D0001",
      quantity: 1,
      diet: "jain",
    }),
  ).rejects.toMatchObject({ code: "DIET_CONFLICT" });
  expect((await viewCart(db, strict)).items).toMatchObject([
    { dish_id: "D0001", quantity: 1 },
  ]);
  await expect(
    edit(strict, {
      operation: "set",
      dish_id: "D0001",
      quantity: 1,
      diet: "nonveg",
    }),
  ).rejects.toMatchObject({ code: "DIET_CONFLICT" });
  await db
    .update(schema.userProfiles)
    .set({ diet: "jain" })
    .where(eq(schema.userProfiles.user_id, strict.userId));
  await expect(previewOrder(db, strict)).rejects.toMatchObject({
    code: "DIET_CONFLICT",
  });
  expect(
    (await edit(strict, { operation: "remove", dish_id: "D0001" })).items,
  ).toEqual([]);
});

it("uses one approval at exactly INR 2000 and rejects expired and superseded previews", async () => {
  const actor = await customer();
  const source = catalogue.dishes.find(({ id }) => id === "D0001")!;
  try {
    await db
      .update(schema.dishes)
      .set({ price_paise: 200_000 })
      .where(eq(schema.dishes.id, source.id));
    await edit(actor, { dish_id: source.id, quantity: 1 });
    const retired = await previewOrder(db, actor);
    const current = await previewOrder(db, actor);
    expect(current.second_confirmation_required).toBe(false);
    await expect(placeOrder(db, actor, retired)).rejects.toMatchObject({
      code: "CONFIRMATION_INVALID",
    });
    const [stored] = await db
      .select()
      .from(schema.orderPreviews)
      .where(
        eq(
          schema.orderPreviews.confirmation_digest,
          tokenDigest(current.confirmation_id),
        ),
      );
    const expiredHandle = opaqueToken();
    await db.insert(schema.orderPreviews).values({
      ...stored,
      id: undefined,
      confirmation_digest: tokenDigest(expiredHandle),
      created_at: new Date(Date.now() - 60_000),
      expires_at: new Date(Date.now() - 1000),
    });
    await expect(
      placeOrder(db, actor, { confirmation_id: expiredHandle }),
    ).rejects.toMatchObject({ code: "CONFIRMATION_INVALID" });
    const result = await placeOrder(db, actor, current);
    expect(result).toMatchObject({ status: "PLACED", total_inr: 2000 });
    if (result.status !== "PLACED")
      throw new Error("The order was not placed.");
    const dispatchSeconds = Math.max(
      120,
      Math.floor(result.eta_minutes * 60 * 0.65),
    );
    const started = new Date(
      Date.parse(result.placed_at) + dispatchSeconds * 1000,
    );
    await expect(
      cancelOrder(db, actor, result.order_id, started),
    ).rejects.toMatchObject({
      code: "CANCELLATION_WINDOW_CLOSED",
    });
    const [dispatched] = await db
      .select({ status: schema.orders.status })
      .from(schema.orders)
      .where(eq(schema.orders.id, result.order_id));
    expect(dispatched.status).toBe("OUT_FOR_DELIVERY");
    const late = new Date(Date.parse(result.placed_at) + 86_400_000);
    expect((await trackOrder(db, actor, result.order_id, late)).status).toBe(
      "DELIVERED",
    );
    await expect(placeOrder(db, actor, current)).rejects.toMatchObject({
      code: "CONFIRMATION_INVALID",
    });
  } finally {
    await db
      .update(schema.dishes)
      .set({ price_paise: source.price_paise })
      .where(eq(schema.dishes.id, source.id));
  }
});

it("blocks placement when a new allergen restriction conflicts with a previewed dish", async () => {
  const target = catalogue.dishes.find(
    (dish) =>
      dish.allergens.includes("peanut") &&
      catalogue.restaurants.some(
        ({ id, is_open }) => dish.restaurant_id === id && is_open,
      ),
  )!;
  const restaurant = catalogue.restaurants.find(
    ({ id }) => id === target.restaurant_id,
  )!;
  const actor = await customer({ city: restaurant.city, diet: "nonveg" });
  await edit(actor, { dish_id: target.id, quantity: 1 });
  const preview = await previewOrder(db, actor);
  await db
    .update(schema.userProfiles)
    .set({ allergens: ["peanut"] })
    .where(eq(schema.userProfiles.user_id, actor.userId));
  await expect(placeOrder(db, actor, preview)).rejects.toMatchObject({
    code: "ALLERGEN_CONFLICT",
  });
  expect((await viewCart(db, actor)).issues).toContain("ALLERGEN_CONFLICT");
  expect(
    await db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.user_id, actor.userId)),
  ).toHaveLength(0);
});

it("revalidates policy and current prices at placement, then invalidates an edited preview", async () => {
  const actor = await customer();
  const dish = catalogue.dishes.find(({ id }) => id === "D0001")!;
  await edit(actor, { dish_id: dish.id, quantity: 1 });
  const preview = await previewOrder(db, actor);
  expect(preview.total_inr).toBe(343);
  expect(preview.masked_address).toBe("Saved delivery address in Bengaluru");
  try {
    await db
      .update(schema.restaurants)
      .set({ is_open: false })
      .where(eq(schema.restaurants.id, dish.restaurant_id));
    await expect(placeOrder(db, actor, preview)).rejects.toMatchObject({
      code: "RESTAURANT_CLOSED",
    });
    await db
      .update(schema.restaurants)
      .set({ is_open: true })
      .where(eq(schema.restaurants.id, dish.restaurant_id));
    await db
      .update(schema.dishes)
      .set({ price_paise: dish.price_paise + 100 })
      .where(eq(schema.dishes.id, dish.id));
    await expect(placeOrder(db, actor, preview)).rejects.toMatchObject({
      code: "PREVIEW_CHANGED",
    });
  } finally {
    await db
      .update(schema.restaurants)
      .set({ is_open: true })
      .where(eq(schema.restaurants.id, dish.restaurant_id));
    await db
      .update(schema.dishes)
      .set({ price_paise: dish.price_paise })
      .where(eq(schema.dishes.id, dish.id));
  }
  await edit(actor, { operation: "set", dish_id: dish.id, quantity: 2 });
  await expect(placeOrder(db, actor, preview)).rejects.toMatchObject({
    code: "PREVIEW_CHANGED",
  });
});

it("requires an independent challenge for high totals and makes competing placements produce one order", async () => {
  const actor = await customer();
  const other = await customer();
  await edit(actor, { dish_id: "D0001", quantity: 6 });
  const { confirmation_id } = await previewOrder(db, actor);
  await expect(
    placeOrder(db, other, { confirmation_id }),
  ).rejects.toMatchObject({ code: "CONFIRMATION_INVALID" });
  const challenge = await placeOrder(db, actor, { confirmation_id });
  expect(challenge.status).toBe("SECOND_CONFIRMATION_REQUIRED");
  expect(
    await db
      .select()
      .from(schema.orders)
      .where(eq(schema.orders.user_id, actor.userId)),
  ).toHaveLength(0);
  await expect(
    placeOrder(db, actor, {
      confirmation_id,
      second_confirmation_id: opaqueToken(),
    }),
  ).rejects.toMatchObject({ code: "SECOND_CONFIRMATION_INVALID" });
  if (challenge.status !== "SECOND_CONFIRMATION_REQUIRED")
    throw new Error("Second approval was skipped.");
  const request = {
    confirmation_id,
    second_confirmation_id: challenge.second_confirmation_id,
  };
  const attempts = await Promise.allSettled([
    placeOrder(db, actor, request),
    placeOrder(db, actor, request),
  ]);
  expect(attempts.map(({ status }) => status).sort()).toEqual([
    "fulfilled",
    "rejected",
  ]);
  const [order] = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.user_id, actor.userId));
  expect(order.total_paise).toBe(205_800);
  expect((await viewCart(db, actor)).items).toEqual([]);
  await expect(trackOrder(db, other, order.id)).rejects.toMatchObject({
    code: "ORDER_NOT_FOUND",
  });
  await expect(cancelOrder(db, other, order.id)).rejects.toMatchObject({
    code: "ORDER_NOT_FOUND",
  });
  expect(
    (
      await trackOrder(
        db,
        actor,
        order.id,
        new Date(order.placed_at.getTime() + 31_000),
      )
    ).status,
  ).toBe("ACCEPTED");
  expect(
    (
      await cancelOrder(
        db,
        actor,
        order.id,
        new Date(order.placed_at.getTime() + 35_000),
      )
    ).status,
  ).toBe("CANCELLED");
  expect(
    (
      await trackOrder(
        db,
        actor,
        order.id,
        new Date(order.placed_at.getTime() + 3_600_000),
      )
    ).status,
  ).toBe("CANCELLED");
});

it("requires the REST session, rejects supplied prices, and serves the same cart totals", async () => {
  const session = await signup(
    db,
    signupInput.parse({
      name: "Local fixture",
      email: "commerce@example.test",
      password: "Local Fixture Password",
      city: "Bengaluru",
      diet: "veg",
    }),
    undefined,
  );
  const headers = {
    cookie: `__Host-twiggy_session=${session}`,
    origin,
    "content-type": "application/json",
  };
  const request = (body: unknown) =>
    new NextRequest(`${origin}/api/commerce/cart`, {
      method: "PATCH",
      headers,
      body: JSON.stringify(body),
    });
  expect(
    (
      await handleCommerceRequest(
        new NextRequest(`${origin}/api/commerce/cart`),
        ["cart"],
      )
    ).status,
  ).toBe(401);
  expect(
    (
      await handleCommerceRequest(
        request({ dish_id: "D0001", quantity: 1, price_inr: 1 }),
        ["cart"],
      )
    ).status,
  ).toBe(400);
  const added = await handleCommerceRequest(
    request({ dish_id: "D0001", quantity: 1 }),
    ["cart"],
  );
  expect(await added.json()).toMatchObject({ currency: "INR", total_inr: 343 });
  const fetched = await handleCommerceRequest(
    new NextRequest(`${origin}/api/commerce/cart?userId=spoofed`, { headers }),
    ["cart"],
  );
  expect(await fetched.json()).toMatchObject({
    total_inr: 343,
    items: [{ dish_id: "D0001" }],
  });
  const place = (body: unknown) =>
    handleCommerceRequest(
      new NextRequest(`${origin}/api/commerce/checkout/place`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      }),
      ["checkout", "place"],
    );
  expect((await place({})).status).toBe(400);
  expect(
    (await place({ confirmation_id: opaqueToken(), confirmed: true })).status,
  ).toBe(400);
  expect(
    await (await place({ confirmation_id: opaqueToken() })).json(),
  ).toMatchObject({
    error: { code: "CONFIRMATION_INVALID" },
  });
});

it("at exactly INR 2001 the first approval issues only a digest-bound second challenge", async () => {
  const actor = await customer({ budget: 2001, allergens: ["peanuts"] });
  const source = catalogue.dishes.find(({ id }) => id === "D0001")!;
  try {
    await db
      .update(schema.dishes)
      .set({ price_paise: 200_100 })
      .where(eq(schema.dishes.id, source.id));
    await edit(actor, { dish_id: source.id, quantity: 1 });
    const preview = await previewOrder(db, actor);
    expect(preview).toMatchObject({
      restaurant: { restaurant_id: "R001", is_open: true },
      dietary_validation: { status: "passed", diet: "veg" },
      allergen_validation: { status: "passed", excluded_allergens: ["peanut"] },
      budget_warnings: ["This order uses your full default budget."],
      second_confirmation_required: true,
      total_inr: 2001,
    });
    const confirmation_id = preview.confirmation_id;
    const first = await placeOrder(db, actor, { confirmation_id });
    expect(first.status).toBe("SECOND_CONFIRMATION_REQUIRED");
    if (first.status !== "SECOND_CONFIRMATION_REQUIRED")
      throw new Error("Expected a second challenge.");
    const [stored] = await db
      .select()
      .from(schema.orderPreviews)
      .where(
        eq(
          schema.orderPreviews.confirmation_digest,
          tokenDigest(confirmation_id),
        ),
      );
    expect(stored.expires_at.getTime() - stored.created_at.getTime()).toBe(
      300_000,
    );
    expect(stored.second_approval_digest).toBe(
      tokenDigest(first.second_confirmation_id),
    );
    expect(stored.consumed_at).toBeNull();
    expect(
      await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.user_id, actor.userId)),
    ).toHaveLength(0);
    expect((await viewCart(db, actor)).items).toHaveLength(1);
    await expect(
      placeOrder(db, actor, {
        confirmation_id,
        second_confirmation_id: confirmation_id,
      }),
    ).rejects.toMatchObject({ code: "SECOND_CONFIRMATION_INVALID" });
    const approval = {
      confirmation_id,
      second_confirmation_id: first.second_confirmation_id,
    };
    const placed = await placeOrder(db, actor, approval);
    expect(placed).toMatchObject({ status: "PLACED", total_inr: 2001 });
    await expect(placeOrder(db, actor, approval)).rejects.toMatchObject({
      code: "CONFIRMATION_INVALID",
    });
  } finally {
    await db
      .update(schema.dishes)
      .set({ price_paise: source.price_paise })
      .where(eq(schema.dishes.id, source.id));
  }
});

it("protects the status stream and polling endpoint with the same ownership checks", async () => {
  const owner = await customer();
  const foreign = await customer();
  await edit(owner, { dish_id: "D0001", quantity: 1 });
  const preview = await previewOrder(db, owner);
  const order = await placeOrder(db, owner, {
    confirmation_id: preview.confirmation_id,
  });
  if (order.status !== "PLACED") throw new Error("Expected an order.");
  const request = (action: string, token?: string) =>
    new NextRequest(`${origin}/api/orders/${order.order_id}${action}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  expect(
    (await handleOrderRequest(request("/events"), order.order_id, "events"))
      .status,
  ).toBe(401);
  expect(
    (
      await handleOrderRequest(
        request("/events", foreign.token),
        order.order_id,
        "events",
      )
    ).status,
  ).toBe(404);
  expect(
    (
      await handleOrderRequest(
        request("", foreign.token),
        order.order_id,
        "track",
      )
    ).status,
  ).toBe(404);
  const polling = await handleOrderRequest(
    request("", owner.token),
    order.order_id,
    "track",
  );
  expect(await polling.json()).toMatchObject({
    order_id: order.order_id,
    status: "PLACED",
  });
  const stream = await handleOrderRequest(
    request("/events", owner.token),
    order.order_id,
    "events",
  );
  expect(stream.headers.get("content-type")).toContain("text/event-stream");
  const reader = stream.body!.getReader();
  try {
    const frame = new TextDecoder().decode((await reader.read()).value);
    expect(frame).toContain("event: status");
    expect(frame).toContain(order.order_id);
  } finally {
    await reader.cancel();
  }
});

it("checks every supplied family in every city against independent source dish membership", async () => {
  const cities = [...new Set(catalogue.restaurants.map((r) => r.city))];
  const families = [...new Set(catalogue.dishes.map((d) => family(d.name)))];
  const tokenize = (name: string) =>
    new Set(family(name).match(/[a-z]+/g) ?? []);
  for (const city of cities) {
    const diner = await customer({ city, diet: "nonveg" });
    const open = new Set(
      catalogue.restaurants
        .filter((r) => r.city === city && r.is_open)
        .map((r) => r.id),
    );
    const dishes = catalogue.dishes.filter((d) => open.has(d.restaurant_id));
    for (const query of families) {
      const terms = [...tokenize(query)];
      const expected = dishes.filter((d) => {
        const dish = tokenize(d.name);
        return terms.every((t) => dish.has(t));
      });
      const actual = await searchRestaurants(db, diner, {
        dish_name: query,
        limit: 50,
      });
      expect(
        actual.restaurants
          .flatMap((r) => r.matching_dishes.map((d) => d.dish_id))
          .sort(),
        city + " / " + query,
      ).toEqual(expected.map((d) => d.id).sort());
      for (const place of actual.restaurants) {
        expect(place.matching_dish_count).toBe(place.matching_dishes.length);
        expect(place.minimum_matching_price).toBe(
          Math.min(...place.matching_dishes.map((d) => d.price_inr)),
        );
        expect(place.representative_image).toBe(
          photo(place.representative_dish!.name),
        );
      }
    }
  }
}, 60_000);

it("honors dish intent, exact original names, price, diet, allergens, and city changes", async () => {
  const diner = await customer({ diet: "nonveg" });
  const search = (query: string) =>
    searchRestaurants(db, diner, { query, limit: 50 });
  const dosa = (await search("dosa")).restaurants;
  expect(
    Object.fromEntries(
      dosa.map((r) => [r.restaurant_id, r.matching_dish_count]),
    ),
  ).toEqual({ R001: 7, R085: 8 });
  expect((await search("dosai")).restaurants).toEqual(dosa);
  expect(
    (await search("biryani")).restaurants.map((r) => r.restaurant_id),
  ).not.toContain("R031");
  expect(
    (await search("desserts")).restaurants.map((r) => r.restaurant_id),
  ).toEqual(expect.arrayContaining(["R007", "R031"]));
  const [dessert] = (await search("Dosa Junction 7")).restaurants;
  expect(dessert).toMatchObject({
    restaurant_id: "R007",
    name: "Dosa Junction 7",
    display_name: restaurantDisplayName("R007", "Dosa Junction 7"),
  });
  expect(dessert.matching_dishes.every((d) => !/dosa/i.test(d.name))).toBe(
    true,
  );
  for (const place of (await search("dosa under ₹300")).restaurants)
    expect(
      place.matching_dishes.every(
        (d) => /dosa/i.test(d.name) && d.price_inr < 300,
      ),
    ).toBe(true);
  for (const place of (await search("vegetarian dosa")).restaurants)
    expect(place.matching_dishes.every((d) => d.veg_type === "veg")).toBe(true);
  for (const place of (await search("peanut-free desserts")).restaurants)
    expect(
      place.matching_dishes.every((d) => !d.allergens.includes("peanut")),
    ).toBe(true);
  expect((await search("pizza")).total).toBe(0);
  expect((await search("chai")).total).toBe(0);
  await db
    .update(schema.userProfiles)
    .set({ city: "Mumbai", diet: "jain" })
    .where(eq(schema.userProfiles.user_id, diner.userId));
  const next = (await search("dosa")).restaurants;
  expect(
    next.every(
      (p) =>
        p.city === "Mumbai" &&
        p.matching_dishes.every((d) => d.jain_friendly && d.veg_type === "veg"),
    ),
  ).toBe(true);
  expect(next.every((p) => !["R001", "R085"].includes(p.restaurant_id))).toBe(
    true,
  );
});

it("keeps a canonical order snapshot and one restaurant identity at checkout", async () => {
  const diner = await customer();
  const details = await restaurantDetails(db, diner, "R001");
  const cart = await edit(diner, { dish_id: "D0001", quantity: 1 });
  const preview = await previewOrder(db, diner);
  expect(cart.restaurant_id).toBe(details.restaurant_id);
  expect(preview.restaurant).toMatchObject({
    restaurant_id: details.restaurant_id,
    name: details.name,
    display_name: details.display_name,
  });
  const placed = await placeOrder(db, diner, {
    confirmation_id: preview.confirmation_id,
  });
  expect(placed.status).toBe("PLACED");
  if (placed.status === "PLACED") {
    const order = await trackOrder(db, diner, placed.order_id);
    expect(order.restaurant_id).toBe(details.restaurant_id);
    expect(order.restaurant_name).toBe(details.original_name);
    expect(
      restaurantDisplayName(order.restaurant_id, order.restaurant_name),
    ).toBe(details.display_name);
  }
});
