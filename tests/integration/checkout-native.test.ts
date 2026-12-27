import { setTimeout as delay } from "node:timers/promises";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { expect, it, vi } from "vitest";
import { authenticateBearer } from "@/lib/auth/credentials";
import { issueEvaluationToken } from "@/lib/auth/accounts";
import { editCart, viewCart } from "@/lib/commerce/cart";
import { placeOrder, previewOrder } from "@/lib/commerce/orders";
import * as schema from "@/lib/db/schema";
import { evalTokenInput } from "@/lib/validators/auth";
import { readCatalogue } from "../../scripts/catalogue-source";
import { seedCatalogue } from "../../scripts/catalogue-db";

vi.mock("server-only", () => ({}));

const connection = process.env.TWIGGY_DISPOSABLE_CHECKOUT_DB;

it.skipIf(!connection)(
  "native PostgreSQL serializes two connections racing to consume one confirmation",
  async () => {
    const url = new URL(connection!);
    if (url.hostname !== "127.0.0.1" || !url.port) {
      throw new Error(
        "This test requires a fresh disposable loopback PostgreSQL database.",
      );
    }
    const pool = new Pool({ connectionString: connection, max: 3 });
    try {
      const { rows } = await pool.query<{ empty: boolean }>(
        "select to_regclass('public.users') is null and to_regclass('public.restaurants') is null as empty",
      );
      if (!rows[0]?.empty)
        throw new Error(
          "Refusing to seed a database with existing Twiggy tables.",
        );
      await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
      await seedCatalogue(drizzle(pool), await readCatalogue());
      const db = drizzle(pool, { schema });
      const bearer = await issueEvaluationToken(
        db,
        evalTokenInput.parse({
          city: "Bengaluru",
          diet: "veg",
          allergens: [],
          budget: 500,
        }),
      );
      const actor = await authenticateBearer(
        db,
        new Headers({ authorization: `Bearer ${bearer}` }),
      );
      if (!actor) throw new Error("The test actor could not authenticate.");
      await editCart(db, actor, {
        operation: "add",
        dish_id: "D0001",
        quantity: 1,
      });
      const { confirmation_id } = await previewOrder(db, actor);
      const supervisor = await pool.connect();
      let attempts:
        | Promise<
            PromiseSettledResult<Awaited<ReturnType<typeof placeOrder>>>[]
          >
        | undefined;
      try {
        await supervisor.query("begin");
        await supervisor.query(
          "select id from public.carts where user_id = $1 for update",
          [actor.userId],
        );
        attempts = Promise.allSettled([
          placeOrder(db, actor, { confirmation_id }),
          placeOrder(db, actor, { confirmation_id }),
        ]);
        const deadline = Date.now() + 4000;
        let blocked = 0;
        while (blocked < 2 && Date.now() < deadline) {
          await supervisor.query("select pg_stat_clear_snapshot()");
          const result = await supervisor.query<{ count: number }>(
            "select count(*)::int from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and query like '%carts%for update%'",
          );
          blocked = result.rows[0].count;
          if (blocked < 2) await delay(20);
        }
        expect(blocked).toBe(2);
        await supervisor.query("commit");
      } finally {
        await supervisor.query("rollback");
        supervisor.release();
        await attempts;
      }
      const results = await attempts!;
      expect(results.map(({ status }) => status).sort()).toEqual([
        "fulfilled",
        "rejected",
      ]);
      const rejection = results.find((result) => result.status === "rejected");
      expect(rejection).toMatchObject({
        reason: { code: "CONFIRMATION_INVALID" },
      });
      const orders = await db
        .select()
        .from(schema.orders)
        .where(eq(schema.orders.user_id, actor.userId));
      expect(orders).toHaveLength(1);
      expect(
        await db
          .select()
          .from(schema.orderItems)
          .where(eq(schema.orderItems.order_id, orders[0].id)),
      ).toHaveLength(1);
      expect((await viewCart(db, actor)).items).toHaveLength(0);
    } finally {
      await pool.end();
    }
  },
  20_000,
);
