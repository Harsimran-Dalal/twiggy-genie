import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { dishes, orders, restaurants } from "@/lib/db/schema";
import type { Actor, CommerceDatabase } from "./catalogue";

export async function deliveredMemory(db: CommerceDatabase, actor: Actor) {
  const delivered = await db
    .select({
      id: orders.id,
      restaurantId: orders.restaurant_id,
      totalPaise: orders.total_paise,
      snapshot: orders.snapshot,
      cuisine: restaurants.cuisine,
    })
    .from(orders)
    .innerJoin(restaurants, eq(restaurants.id, orders.restaurant_id))
    .where(
      and(eq(orders.user_id, actor.userId), eq(orders.status, "DELIVERED")),
    )
    .orderBy(desc(orders.placed_at), desc(orders.id))
    .limit(30);
  const dishCounts = new Map<string, number>(),
    restaurantCounts = new Map<string, number>(),
    cuisineCounts = new Map<string, number>();
  const baskets = new Map<
    string,
    { count: number; order: (typeof delivered)[number] }
  >();
  function increment(counts: Map<string, number>, key: string, by = 1) {
    counts.set(key, (counts.get(key) ?? 0) + by);
  }
  for (const order of delivered) {
    increment(restaurantCounts, order.restaurantId);
    increment(cuisineCounts, order.cuisine);
    for (const line of order.snapshot.lines)
      increment(dishCounts, line.dish_id, line.quantity);
    const key = JSON.stringify([
      order.restaurantId,
      order.snapshot.lines.map((l) => [l.dish_id, l.quantity]).sort(),
    ]);
    const previous = baskets.get(key);
    baskets.set(key, {
      count: (previous?.count ?? 0) + 1,
      order: previous?.order ?? order,
    });
  }
  const ids = [...dishCounts.keys()];
  const spices = ids.length
    ? await db
        .select({ id: dishes.id, spice: dishes.spice_level })
        .from(dishes)
        .where(inArray(dishes.id, ids))
    : [];
  const units = spices.reduce((sum, d) => sum + (dishCounts.get(d.id) ?? 0), 0);
  const typicalSpice = units
    ? spices.reduce(
        (sum, d) => sum + d.spice * (dishCounts.get(d.id) ?? 0),
        0,
      ) / units
    : null;
  const amounts = delivered.map((o) => o.totalPaise).sort((a, b) => a - b);
  const middle = Math.floor(amounts.length / 2);
  const typicalBudgetInr = amounts.length
    ? (amounts[middle] + amounts[Math.floor((amounts.length - 1) / 2)]) / 200
    : null;
  const rank = (counts: Map<string, number>) =>
    [...counts].sort((a, b) => b[1] - a[1]);
  const usual = [...baskets.values()].sort((a, b) => b.count - a.count)[0]
    ?.order;
  return {
    dishCounts,
    restaurantCounts,
    cuisines: rank(cuisineCounts).map(([name]) => name),
    typicalBudgetInr,
    typicalSpice,
    usual,
  };
}
export type DeliveredMemory = Awaited<ReturnType<typeof deliveredMemory>>;
