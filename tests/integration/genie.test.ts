import { randomBytes, randomUUID } from "node:crypto";
import { APICallError } from "ai";
import { issueEvaluationToken } from "@/lib/auth/accounts";
import { evalTokenInput } from "@/lib/validators/auth";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { DELETE as clearChat, POST as chat } from "@/app/api/chat/route";
import { POST as mcp } from "@/app/mcp/route";
import { searchDishes } from "@/lib/commerce/catalogue";
import { trackOrder } from "@/lib/commerce/orders";
import { deliveredMemory } from "@/lib/commerce/preference-memory";
import type { Provider } from "@/lib/ai/provider";
import { opaqueToken, tokenDigest } from "@/lib/auth/credentials";
import * as schema from "@/lib/db/schema";
import type { GenieEvent } from "@/types/genie";
import { seedCatalogue } from "../../scripts/catalogue-db";
import { readCatalogue } from "../../scripts/catalogue-source";

const { streamProvider } = vi.hoisted(() => ({
  streamProvider: vi.fn<Provider>(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ getDatabase: () => db }));
vi.mock("@/lib/ai/provider", async (load) => ({
  ...(await load<typeof import("@/lib/ai/provider")>()),
  streamProvider,
}));

const pg = new PGlite();
const db = drizzle(pg, { schema });
const wireMethods: string[] = [];
let origin: string;
const server = createServer(async (incoming, outgoing) => {
  const chunks: Buffer[] = [];
  for await (const chunk of incoming) chunks.push(Buffer.from(chunk));
  try {
    const body = Buffer.concat(chunks).toString("utf8");
    if (body) wireMethods.push(JSON.parse(body).method);
    const response = await mcp(
      new NextRequest(`${origin}/mcp`, {
        method: incoming.method,
        headers: new Headers(incoming.headers as Record<string, string>),
        body: body || undefined,
      }),
    );
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    outgoing.writeHead(500).end();
  }
});

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "./drizzle" });
  await seedCatalogue(drizzle(pg), await readCatalogue());
  await new Promise<void>((resolve, reject) =>
    server.once("error", reject).listen(0, "127.0.0.1", resolve),
  );
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("SESSION_SECRET", randomBytes(32).toString("hex"));
  vi.stubEnv("VERCEL", "");
}, 30_000);

afterAll(async () => {
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });
  await pg.close();
  vi.unstubAllEnvs();
});

async function actor(
  budget = 100_000,
  profile: Partial<typeof schema.userProfiles.$inferInsert> = {},
) {
  const id = randomUUID();
  const token = opaqueToken();
  await db
    .insert(schema.users)
    .values({ id, email: `${id}@example.test`, password_hash: "fixture" });
  await db.insert(schema.userProfiles).values({
    user_id: id,
    address: "Test South Bengaluru",
    latitude: 12.9716,
    longitude: 77.5946,
    city: "Bengaluru",
    diet: "veg",
    allergens: ["peanut"],
    budget_paise: budget,
    ...profile,
  });
  await db.insert(schema.sessions).values({
    user_id: id,
    token_digest: tokenDigest(token),
    expires_at: sql`now() + interval '1 hour'`,
  });
  const conversation = randomUUID();
  const cookie = `twiggy_session=${token}`;
  return { id, conversation, cookie };
}

function send(
  session: Awaited<ReturnType<typeof actor>>,
  message: string,
  options?: {
    conversation?: string;
    turn?: string;
    approval?: string;
    origin?: string;
    cookie?: string;
    source?: "voice" | "keyboard" | "button";
  },
) {
  return chat(
    new NextRequest(`${origin}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        origin: options?.origin ?? origin,
        cookie: options?.cookie ?? session.cookie,
      },
      body: JSON.stringify({
        conversation_id: options?.conversation ?? session.conversation,
        turn_id: options?.turn ?? randomUUID(),
        message,
        approval_id: options?.approval,
        source: options?.source,
      }),
    }),
  );
}
async function events(
  session: Awaited<ReturnType<typeof actor>>,
  message: string,
  options?: Parameters<typeof send>[2],
) {
  const response = await send(session, message, options);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/event-stream");
  const raw = await response.text();
  expect(raw).not.toMatch(
    /confirmation_id|second_confirmation_id|[A-Za-z0-9_-]{43}/,
  );
  return raw
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice(6)) as GenieEvent);
}

test("streams guarded discovery through actual MCP and retains restrictions in owner-scoped history", async () => {
  const session = await actor();
  streamProvider.mockImplementationOnce(async (_name, ctx) => {
    const result = (await ctx.execute("search_restaurants", {
      budget: { amount: 1000, comparison: "at_most" },
      max_delivery_eta: 55,
      diet: "nonveg",
    })) as {
      restaurants: Array<{
        dishes: Array<{
          price_inr: number;
          eta_minutes: number;
          veg_type: string;
          spice_level: number;
          allergens: string[];
        }>;
      }>;
    };
    const dishes = result.restaurants.flatMap((place) => place.dishes);
    expect(dishes.length).toBeGreaterThan(0);
    expect(
      dishes.every(
        (dish) =>
          dish.price_inr < 300 &&
          dish.eta_minutes <= 30 &&
          dish.veg_type === "veg" &&
          dish.spice_level >= 4 &&
          !dish.allergens.includes("peanut"),
      ),
    ).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(/open_hours|description/);
    ctx.text("Here are matching options.");
    ctx.usage({ input: 40, output: 6, cached: null });
  });
  const response = await events(
    session,
    "I would like something spicy under 300, vegetarian, no peanuts and delivered within 30 minutes.",
  );
  expect(response.slice(0, 3)).toEqual([
    expect.objectContaining({ type: "tool_start" }),
    expect.objectContaining({ type: "tool_result", ok: true }),
    {
      type: "text_delta",
      delta: "I found a few options that match your preferences.",
    },
  ]);
  expect(response.at(-1)).toMatchObject({ type: "done" });
  const cards = response.find((event) => event.type === "recommendations");
  expect(cards?.dishes).toHaveLength(3);
  expect(
    cards?.dishes.every(
      (dish) =>
        dish.price < 300 &&
        dish.eta !== null &&
        dish.eta <= 30 &&
        dish.veg_type === "veg" &&
        !dish.allergens.includes("peanut"),
    ),
  ).toBe(true);
  expect(JSON.stringify(cards)).not.toMatch(/open_hours|description/);
  expect(response.filter((event) => event.type === "text_delta")).toHaveLength(
    1,
  );
  expect(wireMethods).toEqual(
    expect.arrayContaining(["initialize", "tools/list", "tools/call"]),
  );
  const [row] = await db
    .select()
    .from(schema.conversations)
    .where(eq(schema.conversations.id, session.conversation));
  expect(row.genie_context.constraints).toMatchObject({
    diet: "veg",
    excluded_allergens: ["peanut"],
    max_delivery_eta: 30,
    budget: { comparison: "under", amount: 300 },
  });
  const stranger = await actor();
  expect(
    (
      await send(stranger, "What's my total?", {
        conversation: session.conversation,
      })
    ).status,
  ).toBe(404);
  expect(
    (await send(session, "What's my total?", { origin: "https://other.test" }))
      .status,
  ).toBe(403);
  expect((await send(session, "What's my total?", { cookie: "" })).status).toBe(
    401,
  );
}, 30_000);

test("clarifies vague requests and edits a single cart line through MCP without a model", async () => {
  const session = await actor();
  const vague = await events(session, "Something nice");
  expect(vague.filter((event) => event.type === "text_delta")).toEqual([
    { type: "text_delta", delta: "What kind of food are you in the mood for?" },
  ]);
  expect((await events(session, "Make it two")).at(-1)).toMatchObject({
    state: "CLARIFYING",
  });
  expect(await events(session, "Add D0001")).toContainEqual(
    expect.objectContaining({
      type: "cart_update",
      cart: expect.objectContaining({ total_inr: 343 }),
    }),
  );
  expect(await events(session, "Make it two.")).toContainEqual(
    expect.objectContaining({
      type: "cart_update",
      cart: expect.objectContaining({ total_inr: 686 }),
    }),
  );
  expect(await events(session, "What's my total?")).toContainEqual({
    type: "text_delta",
    delta: "Your cart total is ₹686.00.",
  });
  const changed = await events(session, "Actually make it Jain.");
  expect(changed).toContainEqual(
    expect.objectContaining({
      type: "error",
      code: expect.stringMatching(/DIET/),
    }),
  );
  expect(await events(session, "checkout")).not.toContainEqual(
    expect.objectContaining({ type: "preview" }),
  );
}, 30_000);

test("binds approvals to displayed previews and distinct turns, including the high-value challenge", async () => {
  const session = await actor(500_000);
  await events(session, "Add 6 D0001");
  const firstTurn = randomUUID();
  const first = (
    await events(session, "Yes, place the order.", { turn: firstTurn })
  ).find((event) => event.type === "preview")!;
  expect(first).toMatchObject({ stage: "first", quote: { total_inr: 2058 } });
  expect(
    (
      await send(session, "Yes, place the order.", {
        turn: firstTurn,
        approval: first.approval_id,
      })
    ).status,
  ).toBe(409);
  const firstApproval = await events(session, "Yes, place the order.", {
    approval: first.approval_id,
  });
  expect(firstApproval.some((event) => event.type === "order_status")).toBe(
    false,
  );
  const second = firstApproval.find((event) => event.type === "preview")!;
  expect(second).toMatchObject({ stage: "second" });
  expect(second.approval_id).not.toBe(first.approval_id);
  const placed = await events(session, "Yes, confirm the higher total", {
    approval: second.approval_id,
  });
  expect(placed).toContainEqual(
    expect.objectContaining({
      type: "order_status",
      order: expect.objectContaining({ status: "PLACED", total_inr: 2058 }),
    }),
  );
  expect(await events(session, "Where is my order?")).toContainEqual(
    expect.objectContaining({ type: "order_status" }),
  );
  expect(await events(session, "Cancel it.")).toContainEqual(
    expect.objectContaining({
      type: "order_status",
      order: expect.objectContaining({ status: "CANCELLED" }),
    }),
  );
  expect(
    await events(session, "Yes, place the order.", {
      approval: second.approval_id,
    }),
  ).not.toContainEqual(expect.objectContaining({ type: "order_status" }));
  const tokens = await db
    .select()
    .from(schema.apiTokens)
    .where(eq(schema.apiTokens.user_id, session.id));
  expect(
    tokens.every(
      (token) => token.scope === "genie" && token.revoked_at !== null,
    ),
  ).toBe(true);
}, 30_000);

test("swaps a paneer dish for a less spicy eligible item at the same restaurant", async () => {
  const session = await actor();
  await events(session, "Add D0466");
  const reply = await events(
    session,
    "Swap the paneer for something less spicy.",
  );
  const cart = reply.find((event) => event.type === "cart_update")?.cart;
  expect(cart).toMatchObject({
    restaurant_id: "R019",
    items: [{ quantity: 1 }],
  });
  expect(cart?.items[0].dish_id).not.toBe("D0466");
  const [replacement] = await db
    .select()
    .from(schema.dishes)
    .where(eq(schema.dishes.id, cart!.items[0].dish_id));
  expect(replacement).toMatchObject({ restaurant_id: "R019", veg_type: "veg" });
  expect(replacement.spice_level).toBeLessThan(5);
  expect(replacement.allergens).not.toContain("peanut");
}, 30_000);

test("Hinglish constraints and negations are enforced through real MCP", async () => {
  const session = await actor();
  await db
    .update(schema.userProfiles)
    .set({ allergens: [] })
    .where(eq(schema.userProfiles.user_id, session.id));
  const breakfast = await events(session, "Find breakfast");
  const breakfastCards = breakfast.find(
    (e) => e.type === "recommendations",
  )?.dishes;
  expect(breakfastCards?.length).toBeGreaterThan(0);
  expect(
    breakfastCards?.every((d) =>
      /\b(dosa|idli|upma|paratha|vada)\b/i.test(d.dish_name),
    ),
  ).toBe(true);
  expect(
    breakfast.some(
      (e) => e.type === "tool_start" && e.name === "search_restaurants",
    ),
  ).toBe(true);
  const search = await events(session, "300 ke andar kuch spicy veg chahiye");
  expect(
    search
      .find((e) => e.type === "recommendations")
      ?.dishes.every(
        (d) => d.price < 300 && d.veg_type === "veg" && d.spice_level >= 4,
      ),
  ).toBe(true);
  const exclusion = await events(session, "Moongfali bilkul nahi");
  expect(exclusion).toContainEqual(
    expect.objectContaining({
      type: "text_delta",
      delta: expect.stringContaining("peanuts"),
    }),
  );
  const milder = await events(session, "Thoda kam teekha");
  const mild = milder.find((e) => e.type === "recommendations");
  expect(mild?.dishes.length).toBeGreaterThan(0);
  expect(
    mild?.dishes.every(
      (d) =>
        d.spice_level <= 2 && !d.allergens.includes("peanut") && d.price < 300,
    ),
  ).toBe(true);
  const inventory = await searchDishes(
    db,
    { userId: session.id },
    {
      max_price: 149.99,
      vegetarian: true,
      excluded_allergens: ["peanut"],
      max_spice_level: 2,
    },
  );
  const selected = inventory.dishes[0];
  expect(selected).toBeDefined();
  await events(session, "Add " + selected!.dish_id);
  const two = await events(session, "Bhai do kar do");
  expect(
    two.find((e) => e.type === "cart_update")?.cart.items[0].quantity,
  ).toBe(2);
  const alliums = await events(session, "Bina pyaaz lehsun ka khana");
  expect(alliums.find((e) => e.type === "text_delta")?.delta).toContain(
    "does not list onion or garlic",
  );
  expect(
    (await events(session, "Checkout")).find((e) => e.type === "preview"),
  ).toBeUndefined();
  const [saved] = await db
    .select()
    .from(schema.conversations)
    .where(eq(schema.conversations.id, session.conversation));
  expect(saved.genie_context.constraints).toMatchObject({
    diet: "veg",
    excluded_allergens: ["peanut"],
  });
  expect(saved.genie_context.unverifiedAlliumExclusion).toBe(true);
}, 30_000);

test("voice cannot place an order and a later typed Hinglish approval and cancellation use real MCP", async () => {
  const session = await actor();
  await events(session, "Add D0001");
  const preview = (await events(session, "Checkout")).find(
    (e) => e.type === "preview",
  )!;
  const voice = await events(session, "Haan order kar do", {
    approval: preview.approval_id,
    source: "voice",
  });
  expect(
    voice.some((e) => e.type === "tool_start" && e.name === "place_order"),
  ).toBe(false);
  expect(voice.find((e) => e.type === "preview")?.approval_id).toBe(
    preview.approval_id,
  );
  const placed = (
    await events(session, "Haan order kar do", {
      approval: preview.approval_id,
    })
  ).find((e) => e.type === "order_status");
  expect(placed?.order.status).toBe("PLACED");
  expect(
    (await events(session, "Cancel mat karo")).some(
      (e) => e.type === "tool_start" && e.name === "cancel_order",
    ),
  ).toBe(false);
  expect(
    (await events(session, "Nahi cancel karo")).find(
      (e) => e.type === "order_status",
    )?.order.status,
  ).toBe("CANCELLED");
}, 30_000);

test("usual uses repeat delivered baskets, ignores unfinished orders and revalidates today's menu", async () => {
  const session = await actor(),
    other = await actor();
  async function order(quantity: number, delivered: boolean) {
    await events(session, "Add " + quantity + " D0001");
    const preview = (await events(session, "Checkout")).find(
      (e) => e.type === "preview",
    )!;
    const result = (
      await events(session, "Yes, place the order", {
        approval: preview.approval_id,
      })
    ).find((e) => e.type === "order_status")!;
    if (delivered)
      await trackOrder(
        db,
        { userId: session.id },
        result.order.order_id,
        new Date(Date.now() + 24 * 3600 * 1000),
      );
    return result.order.order_id;
  }
  await order(1, true);
  const usual = await order(1, true);
  await order(2, false);
  await order(2, true);
  const memory = await deliveredMemory(db, { userId: session.id });
  expect([
    memory.dishCounts.get("D0001"),
    memory.restaurantCounts.get("R001"),
    memory.typicalBudgetInr,
    memory.cuisines,
  ]).toEqual([4, 3, 343, ["South Indian"]]);
  expect(memory.typicalSpice).toBeGreaterThan(0);
  expect(
    (await events(other, "Order my usual")).find(
      (e) => e.type === "repeat_order",
    ),
  ).toBeUndefined();
  const recap = await events(session, "Order my usual");
  expect(recap.find((e) => e.type === "repeat_order")?.order.order_id).toBe(
    usual,
  );
  expect(
    recap.some((e) => e.type === "tool_start" && e.name === "add_to_cart"),
  ).toBe(false);
  await db
    .update(schema.userProfiles)
    .set({ diet: "jain" })
    .where(eq(schema.userProfiles.user_id, session.id));
  expect(
    (await events(session, "Order my usual")).find(
      (e) => e.type === "repeat_order",
    ),
  ).toBeUndefined();
}, 30_000);

test("a provider quota failure after a completed cart mutation does not replay it", async () => {
  const session = await actor();
  const added = await events(session, "Add D0001");
  expect(added).toContainEqual(
    expect.objectContaining({
      type: "tool_result",
      name: "add_to_cart",
      ok: true,
    }),
  );
  streamProvider.mockImplementationOnce(async (_name, ctx) => {
    await ctx.execute("view_cart", {});
    throw new APICallError({
      message: "quota",
      statusCode: 429,
      url: "https://provider.test",
      requestBodyValues: {},
    });
  });
  const failed = await events(
    session,
    "Could you suggest a particularly nice meal for when my friends visit",
  );
  expect(failed).toContainEqual(
    expect.objectContaining({ type: "error", code: "AI_UNAVAILABLE" }),
  );
  const done = failed.find((event) => event.type === "done");
  expect(done?.attempts).toHaveLength(1);
  const mutations = await db
    .select()
    .from(schema.toolExecutions)
    .where(eq(schema.toolExecutions.user_id, session.id));
  expect(
    mutations.filter((entry) => entry.mutation).map((entry) => entry.tool_name),
  ).toEqual(["add_to_cart"]);
  const cart = await events(session, "What's my total?");
  expect(cart).toContainEqual(
    expect.objectContaining({
      type: "cart_update",
      cart: expect.objectContaining({
        items: [expect.objectContaining({ dish_id: "D0001", quantity: 1 })],
      }),
    }),
  );
});

test("evaluation chat requires a local opt-in key, a fresh evaluation bearer and conversation ownership", async () => {
  const token = await issueEvaluationToken(
    db,
    evalTokenInput.parse({ city: "Bengaluru", diet: "veg", allergens: [] }),
  );
  const another = await issueEvaluationToken(
    db,
    evalTokenInput.parse({ city: "Bengaluru", diet: "veg", allergens: [] }),
  );
  const key = randomBytes(32).toString("hex");
  const conversation_id = randomUUID();
  const original = process.env.DATABASE_URL;
  const originalKey = process.env.TWIGGY_EVAL_CHAT_KEY;
  vi.stubEnv("DATABASE_URL", "postgres://127.0.0.1:5432/disposable");
  vi.stubEnv("TWIGGY_EVAL_CHAT_KEY", key);
  const request = (bearer: string, supplied?: string) =>
    chat(
      new NextRequest(origin + "/api/chat", {
        method: "POST",
        headers: {
          Origin: origin,
          "Content-Type": "application/json",
          Authorization: "Bearer " + bearer,
          ...(supplied ? { "x-twiggy-eval-key": supplied } : {}),
        },
        body: JSON.stringify({
          conversation_id,
          turn_id: randomUUID(),
          message: "Make it two",
        }),
      }),
    );
  try {
    expect((await request(token)).status).toBe(401);
    expect((await request(token, key.slice(1))).status).toBe(401);
    const first = await request(token, key);
    expect(first.status).toBe(200);
    expect(await first.text()).toContain("CLARIFYING");
    expect((await request(another, key)).status).toBe(404);
    vi.stubEnv("VERCEL", "1");
    expect((await request(token, key)).status).toBe(401);
  } finally {
    vi.stubEnv("DATABASE_URL", original);
    vi.stubEnv("TWIGGY_EVAL_CHAT_KEY", originalKey);
    vi.stubEnv("VERCEL", "");
  }
});

test("an explicit city request still requires changing the delivery profile", async () => {
  const session = await actor();
  const replies = await events(session, "Find dessert in Pune");
  expect(replies).toContainEqual(
    expect.objectContaining({
      type: "tool_result",
      name: "search_restaurants",
      ok: false,
      code: "CITY_MISMATCH",
    }),
  );
  expect(
    replies.some(
      (e) => e.type === "recommendations" || e.type === "cart_update",
    ),
  ).toBe(false);
});

test("provider city guesses cannot override a delivery profile on real MCP", async () => {
  const session = await actor(40000, {
    city: "Mumbai",
    diet: "jain",
    latitude: 19.07,
    longitude: 72.87,
  });
  streamProvider.mockImplementationOnce(async (_name, ctx) => {
    await ctx.execute("search_restaurants", { city: "Bengaluru" });
  });
  const replies = await events(
    session,
    "Suggest something for my parents that feels familiar",
  );
  expect(replies).toContainEqual(
    expect.objectContaining({
      type: "tool_result",
      name: "search_restaurants",
      ok: true,
    }),
  );
  const cards = replies.flatMap((e) =>
    e.type === "recommendations" ? e.dishes : [],
  );
  expect(cards.length).toBeGreaterThan(0);
  expect(cards.every((d) => d.veg_type === "veg" && d.jain_friendly)).toBe(
    true,
  );
});

test.each(["Delhi", "Hyderabad", "Pune"] as const)(
  "finds dairy-free vegetarian dinner below the requested cap in %s",
  async (city) => {
    const session = await actor(40000, { city, allergens: ["dairy"] });
    const replies = await events(
      session,
      "Could you suggest a veg dinner without milk below 350?",
    );
    const cards = replies.flatMap((e) =>
      e.type === "recommendations" ? e.dishes : [],
    );
    expect(cards.length).toBeGreaterThan(0);
    expect(
      cards.every(
        (d) =>
          d.veg_type === "veg" &&
          !d.allergens.includes("dairy") &&
          d.price < 350,
      ),
    ).toBe(true);
    expect(replies.find((e) => e.type === "done")?.attempts).toEqual([]);
  },
);

test.each([
  ["Delhi", "Find chicken biryani for two guests"],
  ["Pune", "I'd like chicken biryani for two people"],
  ["Mumbai", "Recommend something sweet below 150 rupees"],
  ["Hyderabad", "I need dessert up to 149"],
  ["Pune", "Get me 10 paneer biryanis for the team"],
] as const)(
  "keeps the request intact when there is no safe exact match in %s",
  async (city, message) => {
    const session = await actor(40000, {
      city,
      diet: message.includes("chicken") ? "nonveg" : "veg",
      allergens: ["tree_nut"],
    });
    const replies = await events(
      session,
      message.replace("I'd like", "I want"),
    );
    expect(replies).toContainEqual(
      expect.objectContaining({
        type: "tool_result",
        name: "search_restaurants",
        ok: true,
      }),
    );
    expect(
      replies.some(
        (e) =>
          e.type === "recommendations" ||
          e.type === "preview" ||
          e.type === "order_status",
      ),
    ).toBe(false);
    expect(replies.find((e) => e.type === "done")?.state).toBe("CLARIFYING");
    expect(
      replies
        .flatMap((e) => (e.type === "text_delta" ? [e.delta] : []))
        .join(""),
    ).toMatch(/couldn't find/i);
  },
);

test("uses two-portion prices and explains an over-budget group quote without preparing checkout", async () => {
  const session = await actor(40000, {
    city: "Mumbai",
    diet: "nonveg",
    allergens: [],
    latitude: 19.07,
    longitude: 72.87,
  });
  const eligible = await events(session, "Find chicken biryani for two guests");
  const cards = eligible.flatMap((e) =>
    e.type === "recommendations" ? e.dishes : [],
  );
  expect(cards.length).toBeGreaterThan(0);
  expect(
    cards.every(
      (d) =>
        d.quantity === 2 &&
        d.total_price === d.price * 2 &&
        d.total_price <= 400,
    ),
  ).toBe(true);
  const over = await events(session, "Order 20 chicken biryanis for the team");
  expect(
    over.flatMap((e) => (e.type === "text_delta" ? [e.delta] : [])).join(""),
  ).toMatch(/lowest matching total for 20 portions.*above your saved budget/i);
  expect(
    over.some(
      (e) =>
        e.type === "preview" ||
        e.type === "cart_update" ||
        e.type === "order_status",
    ),
  ).toBe(false);
});

test("a typed request for something cheaper compares against the cart dish through MCP", async () => {
  const session = await actor();
  await events(session, "Add D0001");
  const replies = await events(session, "Show me something cheaper.");
  const cards = replies.flatMap((event) =>
    event.type === "recommendations" ? event.dishes : [],
  );
  expect(cards.length).toBeGreaterThan(0);
  expect(
    cards.every((card) => card.price < 343 && card.dish_id !== "D0001"),
  ).toBe(true);
  expect(replies.find((event) => event.type === "done")?.attempts).toEqual([]);
  expect(
    replies.some(
      (event) => event.type === "cart_update" || event.type === "order_status",
    ),
  ).toBe(false);
});

test("a mixed yes and quantity edit does not grant checkout approval", async () => {
  const session = await actor();
  await events(session, "Add D0001");
  const display = (await events(session, "Checkout")).find(
    (e) => e.type === "preview",
  );
  expect(display).toBeDefined();
  const replies = await events(session, "Yes, but make it two", {
    approval: display?.approval_id,
  });
  expect(
    replies.some(
      (e) =>
        e.type === "order_status" ||
        (e.type === "tool_start" && e.name === "place_order"),
    ),
  ).toBe(false);
  expect(replies).toContainEqual(
    expect.objectContaining({
      type: "cart_update",
      cart: expect.objectContaining({
        items: [expect.objectContaining({ quantity: 2 })],
      }),
    }),
  );
});

test("clearing history is authenticated, same-origin, owner-scoped and leaves the cart alone", async () => {
  const owner = await actor(),
    other = await actor();
  await events(owner, "Add D0001");
  await events(owner, "What's my total?", { conversation: randomUUID() });
  await events(other, "What's my total?");
  const clear = (cookie: string, requestOrigin: string) =>
    clearChat(
      new NextRequest(origin + "/api/chat", {
        method: "DELETE",
        headers: { origin: requestOrigin, cookie },
      }),
    );
  expect((await clear("", origin)).status).toBe(401);
  expect((await clear(owner.cookie, "https://other.test")).status).toBe(403);
  await db
    .update(schema.conversations)
    .set({ active_until: sql`clock_timestamp() + interval '1 minute'` })
    .where(eq(schema.conversations.id, owner.conversation));
  expect((await clear(owner.cookie, origin)).status).toBe(409);
  await db
    .update(schema.conversations)
    .set({ active_until: null })
    .where(eq(schema.conversations.id, owner.conversation));
  expect((await clear(owner.cookie, origin)).status).toBe(200);
  expect((await clear(owner.cookie, origin)).status).toBe(200);
  expect(
    await db
      .select()
      .from(schema.conversations)
      .where(eq(schema.conversations.user_id, owner.id)),
  ).toHaveLength(0);
  expect(
    await db
      .select()
      .from(schema.messages)
      .where(eq(schema.messages.user_id, owner.id)),
  ).toHaveLength(0);
  expect(
    await db
      .select()
      .from(schema.toolExecutions)
      .where(eq(schema.toolExecutions.user_id, owner.id)),
  ).toHaveLength(0);
  expect(
    await db
      .select()
      .from(schema.conversations)
      .where(eq(schema.conversations.user_id, other.id)),
  ).toHaveLength(1);
  const turn = await events(owner, "What's in my cart?", {
    conversation: randomUUID(),
  });
  expect(
    turn.find((e) => e.type === "cart_update")?.cart.items[0]?.dish_id,
  ).toBe("D0001");
}, 30_000);
