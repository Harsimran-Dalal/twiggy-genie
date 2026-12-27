import "server-only";
import { timingSafeEqual } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { opaqueToken, tokenDigest } from "@/lib/auth/credentials";
import {
  carts,
  cartItems,
  orderItems,
  orderPreviews,
  orders,
  orderStatusHistory,
} from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import { unrestricted } from "@/lib/guardrails/commerce";
import type { PlaceInput } from "@/lib/validators/commerce";
import { deliveredMemory } from "./preference-memory";
import { loadCart, quoteCart } from "./cart";
import { restaurantInfo, type Actor, type CommerceDatabase } from "./catalogue";

const highTotalPaise = 200_000;
type Transaction = Parameters<
  Parameters<CommerceDatabase["transaction"]>[0]
>[0];
type Order = typeof orders.$inferSelect;

function confirmationError() {
  return new ApiError(
    "CONFIRMATION_INVALID",
    409,
    "This confirmation is unavailable. Request a new preview.",
  );
}

function secondApprovalMatches(
  token: string | undefined,
  storedDigest: string | null,
) {
  if (!token || !storedDigest || !/^[a-f0-9]{64}$/.test(storedDigest))
    return false;
  return timingSafeEqual(
    Buffer.from(tokenDigest(token), "hex"),
    Buffer.from(storedDigest, "hex"),
  );
}

export async function previewOrder(db: CommerceDatabase, actor: Actor) {
  return db.transaction(async (tx) => {
    const state = await loadCart(tx, actor, true);
    const quote = quoteCart(state);
    await tx
      .update(orderPreviews)
      .set({ invalidated_at: sql`clock_timestamp()` })
      .where(
        and(
          eq(orderPreviews.user_id, actor.userId),
          eq(orderPreviews.cart_id, quote.cart.id),
          isNull(orderPreviews.invalidated_at),
          isNull(orderPreviews.consumed_at),
        ),
      );
    const token = opaqueToken();
    const [preview] = await tx
      .insert(orderPreviews)
      .values({
        user_id: actor.userId,
        cart_id: quote.cart.id,
        restaurant_id: quote.restaurantId,
        cart_version: quote.cart.version,
        profile_version: state.profile.version,
        confirmation_digest: tokenDigest(token),
        subtotal_paise: quote.totalPaise,
        total_paise: quote.totalPaise,
        snapshot: quote.snapshot,
        created_at: sql`statement_timestamp()`,
        expires_at: sql`statement_timestamp() + INTERVAL '5 minutes'`,
      })
      .returning({ expires: orderPreviews.expires_at });
    return {
      ...quote.summary,
      restaurant: restaurantInfo(quote.restaurant),
      dietary_validation: {
        status: "passed" as const,
        diet: quote.restrictions.diet,
      },
      allergen_validation: {
        status: "passed" as const,
        excluded_allergens: quote.restrictions.excludedAllergens,
      },
      budget_warnings: [
        ...(quote.totalPaise === state.profile.budget_paise
          ? ["This order uses your full default budget."]
          : []),
        ...(quote.totalPaise === quote.restrictions.hardBudget?.paise
          ? ["This order uses your full order-specific budget."]
          : []),
      ],
      confirmation_id: token,
      expires_at: preview.expires.toISOString(),
      masked_address: `Saved delivery address in ${quote.snapshot.city}`,
      second_confirmation_required: quote.totalPaise > highTotalPaise,
      warnings:
        quote.totalPaise > highTotalPaise
          ? ["A second distinct approval is required above INR 2,000."]
          : [],
    };
  });
}

function orderInfo(order: Order) {
  return {
    order_id: order.id,
    restaurant_id: order.restaurant_id,
    status: order.status,
    restaurant_name: order.snapshot.restaurant_name,
    currency: "INR" as const,
    total_inr: order.total_paise / 100,
    placed_at: order.placed_at.toISOString(),
    updated_at: order.updated_at.toISOString(),
    eta_minutes: order.snapshot.eta_minutes,
    items: order.snapshot.lines.map((line) => ({
      dish_id: line.dish_id,
      name: line.name,
      quantity: line.quantity,
      unit_price_inr: line.unit_price_paise / 100,
      line_total_inr: line.line_total_paise / 100,
    })),
  };
}

export async function placeOrder(
  db: CommerceDatabase,
  actor: Actor,
  input: PlaceInput,
) {
  return db.transaction(async (tx) => {
    const state = await loadCart(tx, actor, true);
    if (!state.cart) throw confirmationError();
    const [preview] = await tx
      .select()
      .from(orderPreviews)
      .where(
        and(
          eq(orderPreviews.user_id, actor.userId),
          eq(orderPreviews.cart_id, state.cart.id),
          eq(
            orderPreviews.confirmation_digest,
            tokenDigest(input.confirmation_id),
          ),
          isNull(orderPreviews.consumed_at),
          isNull(orderPreviews.invalidated_at),
          gt(orderPreviews.expires_at, sql`clock_timestamp()`),
        ),
      )
      .for("update");
    if (!preview) throw confirmationError();
    const quote = quoteCart(state);
    if (
      preview.cart_version !== quote.cart.version ||
      preview.profile_version !== state.profile.version ||
      quote.totalPaise !== preview.total_paise ||
      !isDeepStrictEqual(quote.snapshot, preview.snapshot)
    )
      throw new ApiError(
        "PREVIEW_CHANGED",
        409,
        "The cart, prices or delivery details changed. Request a new preview.",
      );

    if (quote.totalPaise > highTotalPaise) {
      if (!input.second_confirmation_id && !preview.second_approval_digest) {
        const challenge = opaqueToken();
        const [issued] = await tx
          .update(orderPreviews)
          .set({
            second_approval_digest: tokenDigest(challenge),
            second_approval_expires_at: sql`least(${orderPreviews.expires_at}, clock_timestamp() + INTERVAL '2 minutes')`,
          })
          .where(
            and(
              eq(orderPreviews.id, preview.id),
              gt(orderPreviews.expires_at, sql`clock_timestamp()`),
            ),
          )
          .returning({ expires: orderPreviews.second_approval_expires_at });
        if (!issued?.expires) throw confirmationError();
        return {
          status: "SECOND_CONFIRMATION_REQUIRED" as const,
          second_confirmation_id: challenge,
          expires_at: issued.expires.toISOString(),
          currency: "INR" as const,
          total_inr: quote.totalPaise / 100,
        };
      }
      if (
        !secondApprovalMatches(
          input.second_confirmation_id,
          preview.second_approval_digest,
        )
      ) {
        throw new ApiError(
          "SECOND_CONFIRMATION_INVALID",
          409,
          "A valid second approval is required. Request a new preview if you lost the challenge.",
        );
      }
    } else if (input.second_confirmation_id) throw confirmationError();

    const [consumed] = await tx
      .update(orderPreviews)
      .set({ consumed_at: sql`clock_timestamp()` })
      .where(
        and(
          eq(orderPreviews.id, preview.id),
          isNull(orderPreviews.consumed_at),
          gt(orderPreviews.expires_at, sql`clock_timestamp()`),
          quote.totalPaise > highTotalPaise
            ? gt(
                orderPreviews.second_approval_expires_at,
                sql`clock_timestamp()`,
              )
            : undefined,
        ),
      )
      .returning({ id: orderPreviews.id });
    if (!consumed) throw confirmationError();
    const [order] = await tx
      .insert(orders)
      .values({
        user_id: actor.userId,
        restaurant_id: quote.restaurantId,
        preview_id: preview.id,
        subtotal_paise: quote.totalPaise,
        total_paise: quote.totalPaise,
        snapshot: quote.snapshot,
        placed_at: sql`statement_timestamp()`,
        updated_at: sql`statement_timestamp()`,
      })
      .returning();
    await tx.insert(orderItems).values(
      quote.snapshot.lines.map(({ name, ...line }) => ({
        ...line,
        dish_name: name,
        order_id: order.id,
        restaurant_id: quote.restaurantId,
      })),
    );
    await tx.insert(orderStatusHistory).values({
      order_id: order.id,
      user_id: actor.userId,
      status: "PLACED",
      occurred_at: order.placed_at,
    });
    await tx.delete(cartItems).where(eq(cartItems.cart_id, quote.cart.id));
    await tx
      .update(carts)
      .set({ restaurant_id: null, restrictions: unrestricted })
      .where(and(eq(carts.id, quote.cart.id), eq(carts.user_id, actor.userId)));
    return { ...orderInfo(order), status: "PLACED" as const };
  });
}

function milestones(order: Order) {
  const eta = order.snapshot.eta_minutes * 60;
  return [
    { status: "PLACED", seconds: 0 },
    { status: "ACCEPTED", seconds: 30 },
    { status: "PREPARING", seconds: 60 },
    {
      status: "OUT_FOR_DELIVERY",
      seconds: Math.max(120, Math.floor(eta * 0.65)),
    },
    { status: "DELIVERED", seconds: Math.max(180, eta) },
  ] as const;
}

async function currentOrder(
  tx: Transaction,
  actor: Actor,
  id: string,
  timeOverride?: Date,
) {
  const owner = and(eq(orders.id, id), eq(orders.user_id, actor.userId));
  const [order] = await tx.select().from(orders).where(owner).for("update");
  if (!order) throw new ApiError("ORDER_NOT_FOUND", 404, "Order not found.");
  if (order.status === "CANCELLED" || order.status === "DELIVERED")
    return { order, now: order.updated_at };
  const [clock] = timeOverride
    ? [{ now: timeOverride }]
    : await tx
        .select({ now: sql`clock_timestamp()`.mapWith(orders.placed_at) })
        .from(orders)
        .where(owner);
  const { now } = clock;

  const schedule = milestones(order);
  const current = schedule.findIndex(({ status }) => status === order.status);
  const elapsed = (now.getTime() - order.placed_at.getTime()) / 1000;
  const next = schedule
    .slice(current + 1)
    .filter(({ seconds }) => elapsed >= seconds);
  const latest = next.at(-1);
  if (!latest) return { order, now };
  await tx
    .insert(orderStatusHistory)
    .values(
      next.map(({ status, seconds }) => ({
        order_id: order.id,
        user_id: actor.userId,
        status,
        occurred_at: new Date(order.placed_at.getTime() + seconds * 1000),
      })),
    )
    .onConflictDoNothing();
  const [updated] = await tx
    .update(orders)
    .set({
      status: latest.status,
      updated_at: new Date(order.placed_at.getTime() + latest.seconds * 1000),
    })
    .where(eq(orders.id, order.id))
    .returning();
  return { order: updated, now };
}

export async function trackOrder(
  db: CommerceDatabase,
  actor: Actor,
  id: string,
  now?: Date,
) {
  return db.transaction(async (tx) =>
    orderInfo((await currentOrder(tx, actor, id, now)).order),
  );
}

export async function listOrders(db: CommerceDatabase, actor: Actor) {
  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.user_id, actor.userId))
    .orderBy(desc(orders.placed_at), desc(orders.id))
    .limit(30);
  return rows.map(orderInfo);
}

export async function latestRepeatableOrder(
  db: CommerceDatabase,
  actor: Actor,
) {
  const { usual } = await deliveredMemory(db, actor);
  if (!usual) return null;
  return {
    order_id: usual.id,
    restaurant_id: usual.restaurantId,
    restaurant_name: usual.snapshot.restaurant_name,
    items: usual.snapshot.lines.map((line) => ({
      dish_id: line.dish_id,
      name: line.name,
      quantity: line.quantity,
      unit_price_inr: line.unit_price_paise / 100,
      line_total_inr: line.line_total_paise / 100,
    })),
  };
}

export async function cancelOrder(
  db: CommerceDatabase,
  actor: Actor,
  id: string,
  timeOverride?: Date,
) {
  const result = await db.transaction(async (tx) => {
    const { order, now } = await currentOrder(tx, actor, id, timeOverride);
    if (order.status === "CANCELLED") return orderInfo(order);
    if (order.status !== "PLACED" && order.status !== "ACCEPTED") {
      return null;
    }
    const [updated] = await tx
      .update(orders)
      .set({ status: "CANCELLED", updated_at: now })
      .where(eq(orders.id, order.id))
      .returning();
    await tx.insert(orderStatusHistory).values({
      order_id: order.id,
      user_id: actor.userId,
      status: "CANCELLED",
      occurred_at: now,
    });
    return orderInfo(updated);
  });
  if (!result)
    throw new ApiError(
      "CANCELLATION_WINDOW_CLOSED",
      409,
      "Preparation has started and this order can no longer be cancelled.",
    );
  return result;
}
