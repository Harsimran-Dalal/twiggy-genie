import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { afterAll, beforeAll, expect, test } from "vitest";
import {
  seedCatalogue,
  validateDatabaseCatalogue,
} from "../../scripts/catalogue-db";
import { readCatalogue } from "../../scripts/catalogue-source";
import {
  cartItems,
  carts,
  conversations,
  dishes,
  messages,
  orderItems,
  orderPreviews,
  orders,
  orderStatusHistory,
  toolExecutions,
  userProfiles,
  users,
} from "@/lib/db/schema";

const client = new PGlite();
const db = drizzle(client);
const migrationConfig = { migrationsFolder: "./drizzle" };
let catalogue: Awaited<ReturnType<typeof readCatalogue>>;

beforeAll(async () => {
  catalogue = await readCatalogue();
  await migrate(db, migrationConfig);
  await seedCatalogue(db, catalogue);
}, 30_000);

afterAll(async () => {
  await client.close();
});

async function createUser() {
  const [user] = await db
    .insert(users)
    .values({ kind: "evaluation" })
    .returning();
  return user;
}

async function createCartFixture() {
  const user = await createUser();
  const dish = catalogue.dishes[0];
  const [profile] = await db
    .insert(userProfiles)
    .values({
      user_id: user.id,
      city: catalogue.restaurants[0].city,
      diet: "nonveg",
      budget_paise: 500_000,
    })
    .returning();
  const [cart] = await db
    .insert(carts)
    .values({
      user_id: user.id,
      restaurant_id: dish.restaurant_id,
    })
    .returning();
  return { user, profile, dish, cart };
}

function previewValues(
  fixture: Awaited<ReturnType<typeof createCartFixture>>,
  price: number,
) {
  const { cart, profile, user, dish } = fixture;
  const now = Date.now();
  return {
    user_id: user.id,
    cart_id: cart.id,
    restaurant_id: dish.restaurant_id,
    cart_version: cart.version,
    profile_version: profile.version,
    confirmation_digest: randomUUID(),
    subtotal_paise: price,
    total_paise: price,
    created_at: new Date(now - 60_000),
    expires_at: new Date(now + 300_000),
    snapshot: {
      version: 1 as const,
      city: profile.city,
      address: "Simulator fixture address",
      latitude: 12.97,
      longitude: 77.59,
      restaurant_name: "Simulator fixture restaurant",
      eta_minutes: 30,
      lines: [
        {
          dish_id: dish.id,
          name: dish.name,
          quantity: 1,
          unit_price_paise: price,
          line_total_paise: price,
        },
      ],
    },
  };
}

test("migrations and seed can run again while keeping original IDs and user data", async () => {
  const user = await createUser();
  await migrate(db, migrationConfig);
  await seedCatalogue(db, catalogue);
  await expect(validateDatabaseCatalogue(db, catalogue)).resolves.toEqual({
    restaurants: 120,
    dishes: 3_000,
    dishesPerRestaurant: 25,
    originalIdsAndAssignments: true,
    allergenCategories: 7,
  });
  expect(
    await db.select({ id: users.id }).from(users).where(eq(users.id, user.id)),
  ).toEqual([{ id: user.id }]);
  expect(catalogue.restaurants[0]).not.toHaveProperty("description");
  await expect(
    db
      .update(dishes)
      .set({ allergens: ["unsupported"] })
      .where(eq(dishes.id, catalogue.dishes[0].id)),
  ).rejects.toHaveProperty("cause.code", "23514");
});

test("cart and profile edits advance versions and ownership constraints reject foreign records", async () => {
  const fixture = await createCartFixture();
  const { user, cart, dish, profile } = fixture;
  const otherUser = await createUser();
  const otherDish = catalogue.dishes.find(
    (item) => item.restaurant_id !== dish.restaurant_id,
  )!;
  const preview = previewValues(fixture, dish.price_paise);
  const [storedPreview] = await db
    .insert(orderPreviews)
    .values(preview)
    .returning();
  await expect(
    db.insert(orderPreviews).values({
      ...preview,
      confirmation_digest: randomUUID(),
      user_id: otherUser.id,
    }),
  ).rejects.toHaveProperty("cause.code", "23503");
  await expect(
    db.insert(cartItems).values({
      cart_id: cart.id,
      dish_id: otherDish.id,
      restaurant_id: otherDish.restaurant_id,
      quantity: 1,
    }),
  ).rejects.toHaveProperty("cause.code", "23503");

  await db.insert(cartItems).values({
    cart_id: cart.id,
    dish_id: dish.id,
    restaurant_id: dish.restaurant_id,
    quantity: 1,
  });
  await db
    .update(cartItems)
    .set({ quantity: 2 })
    .where(eq(cartItems.cart_id, cart.id));
  await db.delete(cartItems).where(eq(cartItems.cart_id, cart.id));
  const [updatedCart] = await db
    .select()
    .from(carts)
    .where(eq(carts.id, cart.id));
  const [updatedProfile] = await db
    .update(userProfiles)
    .set({ budget_paise: profile.budget_paise - 100 })
    .where(eq(userProfiles.user_id, user.id))
    .returning();
  expect(updatedCart.version).toBe(storedPreview.cart_version + 3);
  expect(updatedProfile.version).toBe(storedPreview.profile_version + 1);
  await expect(
    db
      .update(orderPreviews)
      .set({ consumed_at: new Date() })
      .where(eq(orderPreviews.id, storedPreview.id)),
  ).rejects.toHaveProperty(
    "cause.constraint",
    "order_preview_current_versions",
  );
});

test("orders require a consumed preview and preserve immutable line and order snapshots", async () => {
  const fixture = await createCartFixture();
  const otherUser = await createUser();
  const { dish, user } = fixture;
  const price = dish.price_paise;
  const [preview] = await db
    .insert(orderPreviews)
    .values(previewValues(fixture, price))
    .returning();
  const values = {
    user_id: user.id,
    restaurant_id: dish.restaurant_id,
    preview_id: preview.id,
    subtotal_paise: price,
    total_paise: price,
    snapshot: preview.snapshot,
  };
  await expect(db.insert(orders).values(values)).rejects.toHaveProperty(
    "cause.constraint",
    "orders_match_consumed_preview",
  );
  const approvedAt = new Date();
  const order = await db.transaction(async (tx) => {
    await tx
      .update(orderPreviews)
      .set({ consumed_at: approvedAt })
      .where(eq(orderPreviews.id, preview.id));
    const [placed] = await tx.insert(orders).values(values).returning();
    await tx.insert(orderItems).values({
      order_id: placed.id,
      restaurant_id: dish.restaurant_id,
      dish_id: dish.id,
      dish_name: dish.name,
      quantity: 1,
      unit_price_paise: price,
      line_total_paise: price,
    });
    await tx
      .insert(orderStatusHistory)
      .values({ order_id: placed.id, user_id: user.id, status: "PLACED" });
    return placed;
  });

  await expect(db.insert(orders).values(values)).rejects.toHaveProperty(
    "cause.code",
    "23505",
  );
  await expect(
    db
      .update(orderPreviews)
      .set({ consumed_at: null })
      .where(eq(orderPreviews.id, preview.id)),
  ).rejects.toHaveProperty(
    "cause.constraint",
    "order_preview_consumption_immutable",
  );
  await expect(
    db
      .update(orders)
      .set({ total_paise: price + 1 })
      .where(eq(orders.id, order.id)),
  ).rejects.toHaveProperty("cause.constraint", "order_snapshot_immutable");
  await expect(
    db.delete(orderItems).where(eq(orderItems.order_id, order.id)),
  ).rejects.toHaveProperty("cause.constraint", "order_item_immutable");
  await expect(
    db.insert(orderStatusHistory).values({
      order_id: order.id,
      user_id: otherUser.id,
      status: "ACCEPTED",
    }),
  ).rejects.toHaveProperty("cause.code", "23503");
  const [updated] = await db
    .update(orders)
    .set({ status: "ACCEPTED" })
    .where(eq(orders.id, order.id))
    .returning();
  expect(updated.snapshot).toEqual(preview.snapshot);
});

test("a high-total preview requires a currently valid second challenge before consumption", async () => {
  const fixture = await createCartFixture();
  const [preview] = await db
    .insert(orderPreviews)
    .values(previewValues(fixture, 200_001))
    .returning();
  const approvedAt = new Date();
  await expect(
    db
      .update(orderPreviews)
      .set({ consumed_at: approvedAt })
      .where(eq(orderPreviews.id, preview.id)),
  ).rejects.toHaveProperty(
    "cause.constraint",
    "order_previews_valid_consumption",
  );
  await expect(
    db
      .update(orderPreviews)
      .set({
        second_approval_digest: randomUUID(),
        second_approval_expires_at: new Date(approvedAt.getTime() - 1000),
        consumed_at: approvedAt,
      })
      .where(eq(orderPreviews.id, preview.id)),
  ).rejects.toHaveProperty(
    "cause.constraint",
    "order_previews_valid_consumption",
  );
  const [consumed] = await db
    .update(orderPreviews)
    .set({
      second_approval_digest: randomUUID(),
      second_approval_expires_at: new Date(approvedAt.getTime() + 60_000),
      consumed_at: approvedAt,
    })
    .where(eq(orderPreviews.id, preview.id))
    .returning();
  expect(consumed.consumed_at).toBeInstanceOf(Date);
});

test("the database clock rejects consumption of an expired preview", async () => {
  const fixture = await createCartFixture();
  const now = Date.now();
  const [preview] = await db
    .insert(orderPreviews)
    .values({
      ...previewValues(fixture, fixture.dish.price_paise),
      expires_at: new Date(now - 1000),
    })
    .returning();
  await expect(
    db
      .update(orderPreviews)
      .set({ consumed_at: new Date(now - 2000) })
      .where(eq(orderPreviews.id, preview.id)),
  ).rejects.toHaveProperty(
    "cause.constraint",
    "order_previews_valid_consumption",
  );
});

test("conversation ownership and action uniqueness bind tool executions to an owned message", async () => {
  const user = await createUser();
  const otherUser = await createUser();
  const [conversation] = await db
    .insert(conversations)
    .values({ user_id: user.id })
    .returning();
  const draft = {
    conversation_id: conversation.id,
    client_turn_id: randomUUID(),
    role: "user" as const,
    text: "Fixture",
  };
  await expect(
    db.insert(messages).values({ ...draft, user_id: otherUser.id }),
  ).rejects.toHaveProperty("cause.code", "23503");
  const [message] = await db
    .insert(messages)
    .values({ ...draft, user_id: user.id })
    .returning();
  const action = {
    conversation_id: conversation.id,
    message_id: message.id,
    user_id: user.id,
    action_key: "fixture-action",
    tool_name: "add_to_cart",
    mutation: true,
  };
  await db.insert(toolExecutions).values(action);
  await expect(db.insert(toolExecutions).values(action)).rejects.toHaveProperty(
    "cause.code",
    "23505",
  );
});
