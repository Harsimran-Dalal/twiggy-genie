import { randomBytes } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { CallToolResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import {
  cartOutput,
  commerceErrorOutput,
  menuOutput,
  orderOutput,
  placeOutput,
  previewOutput,
  restaurantSearchOutput,
} from "../src/lib/commerce/output";

const requiredTools = [
  "search_restaurants",
  "get_menu",
  "add_to_cart",
  "view_cart",
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order",
] as const;
type ToolName = (typeof requiredTools)[number];
const timeout = 15_000;
const tokenOutput = z.strictObject({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

export class McpSmokeError extends Error {}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new McpSmokeError(message);
}

function endpoints(target: string) {
  let url: URL;
  try {
    url = new URL(target);
  } catch {
    throw new McpSmokeError(
      "Provide a simulator base URL such as http://localhost:3000.",
    );
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  check(
    (url.protocol === "https:" || (url.protocol === "http:" && loopback)) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      ["/", "/mcp", "/mcp/"].includes(url.pathname),
    "Use HTTPS or loopback HTTP and supply only the app origin or its /mcp URL.",
  );
  return {
    mcp: new URL("/mcp", url.origin),
    eval: new URL("/api/eval/token", url.origin),
  };
}

async function fetchExact(url: URL, init: RequestInit) {
  try {
    return await fetch(url, {
      ...init,
      redirect: "error",
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new McpSmokeError(
      `Could not reach the exact ${url.pathname} endpoint within the request timeout.`,
    );
  }
}

async function mintEvalToken(
  url: URL,
  diet: "veg" | "jain",
  allergens: string[],
) {
  const response = await fetchExact(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ city: "Bengaluru", diet, allergens, budget: 500 }),
  });
  check(
    response.status === 200,
    `Evaluation token endpoint returned HTTP ${response.status}.`,
  );
  const parsed = tokenOutput.safeParse(await response.json().catch(() => null));
  check(
    parsed.success,
    "Evaluation token response did not contain exactly one opaque token.",
  );
  return parsed.data.token;
}

async function withClient<T>(
  url: URL,
  token: string,
  run: (client: Client) => Promise<T>,
) {
  const client = new Client({ name: "twiggy-mcp-smoke", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(url, {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
    fetch: (input, init) => fetch(input, { ...init, redirect: "error" }),
  });
  try {
    await client.connect(transport, { timeout }).catch(() => {
      throw new McpSmokeError(
        "The official SDK could not initialize a Streamable HTTP connection.",
      );
    });
    check(
      client.getServerVersion()?.name === "twiggy-genie",
      "Unexpected MCP server identity.",
    );
    return await run(client);
  } finally {
    await client.close();
  }
}

async function invoke(
  client: Client,
  name: ToolName,
  args: Record<string, unknown> = {},
) {
  const result = await client
    .callTool({ name, arguments: args }, undefined, { timeout })
    .catch(() => {
      throw new McpSmokeError(`MCP call failed at ${name}.`);
    });
  const parsed = CallToolResultSchema.safeParse(result);
  check(parsed.success, `${name} did not return an MCP tool result.`);
  check(
    parsed.data.content.some(
      (item) => item.type === "text" && item.text.trim(),
    ),
    `${name} returned no readable text.`,
  );
  return parsed.data;
}

async function success<T extends z.ZodType>(
  client: Client,
  name: ToolName,
  schema: T,
  args?: Record<string, unknown>,
): Promise<z.output<T>> {
  const result = await invoke(client, name, args);
  check(!result.isError, `${name} rejected an eligible smoke-test operation.`);
  const parsed = schema.safeParse(result.structuredContent);
  check(parsed.success, `${name} returned an unexpected structured result.`);
  return parsed.data;
}

async function rejection(
  client: Client,
  name: ToolName,
  args: Record<string, unknown>,
  code: string,
) {
  const result = await invoke(client, name, args);
  const data = commerceErrorOutput.safeParse(result.structuredContent);
  check(
    result.isError && data.success && data.data.error.code === code,
    `${name} did not reject with ${code}.`,
  );
}

function containsDish(items: { dish_id: string }[], dishId: string) {
  return items.some((dish) => dish.dish_id === dishId);
}

async function checkHttp(url: URL, token: string) {
  const cookieOnly = await fetchExact(url, {
    method: "GET",
    headers: { Cookie: "twiggy_session=irrelevant" },
  });
  check(
    cookieOnly.status === 401 && cookieOnly.headers.has("www-authenticate"),
    "Cookie-only MCP requests must receive a bearer challenge.",
  );
  const unauthorizedOptions = await fetchExact(url, { method: "OPTIONS" });
  check(
    unauthorizedOptions.status === 401,
    "Unauthenticated OPTIONS did not require a bearer token.",
  );
  const headers = { Authorization: `Bearer ${token}` };
  const forgedOrigin = await fetchExact(url, {
    method: "POST",
    headers: { ...headers, Origin: "https://untrusted.invalid" },
  });
  check(forgedOrigin.status === 403, "MCP accepted an untrusted Origin.");
  for (const method of ["GET", "DELETE"]) {
    const result = await fetchExact(url, { method, headers });
    check(
      result.status === 405 && result.headers.get("allow") === "POST",
      `Authenticated ${method} must advertise POST-only stateless handling.`,
    );
  }
  const oversized = await fetchExact(url, {
    method: "POST",
    headers: {
      ...headers,
      Accept: "application/json, text/event-stream",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ oversized: "x".repeat(33 * 1024) }),
  });
  check(
    oversized.status === 413,
    "MCP did not reject an oversized request body.",
  );
}

export async function runMcpSmoke(
  target: string,
  announce: (message: string) => void = () => {},
) {
  const urls = endpoints(target);
  const controlToken = await mintEvalToken(urls.eval, "veg", []);
  const allergenToken = await mintEvalToken(urls.eval, "veg", ["peanut"]);
  await checkHttp(urls.mcp, controlToken);
  announce(
    "Bearer authentication, Origin checks and stateless HTTP behavior passed.",
  );

  const evidence = await withClient(urls.mcp, controlToken, async (client) => {
    const { tools } = await client.listTools(undefined, { timeout });
    const requested = new Set<string>(requiredTools);
    check(
      tools.length === requested.size &&
        tools.every(({ name }) => requested.delete(name)),
      "The server did not advertise the exact eight competition tools.",
    );
    check(
      tools.every(
        ({ inputSchema, outputSchema, description }) =>
          inputSchema.type === "object" &&
          outputSchema?.type === "object" &&
          description?.trim(),
      ),
      "A tool is missing its description or schema.",
    );

    const search = await success(
      client,
      "search_restaurants",
      restaurantSearchOutput,
      { cuisine: "South Indian", limit: 50 },
    );
    check(
      search.restaurants.some(
        (restaurant) =>
          restaurant.restaurant_id === "R001" &&
          containsDish(restaurant.matching_dishes, "D0001"),
      ),
      "Restaurant search did not find R001 with D0001.",
    );
    const menu = await success(client, "get_menu", menuOutput, {
      restaurant_id: "R001",
      limit: 50,
    });
    const dish = menu.dishes.find(({ dish_id }) => dish_id === "D0001");
    const peanutDish = menu.dishes.find(({ allergens }) =>
      allergens.includes("peanut"),
    );
    check(
      menu.restaurant.restaurant_id === "R001" && dish && peanutDish,
      "R001 is missing the eligible ordering or allergen-control dish.",
    );

    await rejection(
      client,
      "add_to_cart",
      { dish_id: "D0001", quantity: 1, price_inr: 1 },
      "INVALID_INPUT",
    );
    const added = await success(client, "add_to_cart", cartOutput, {
      dish_id: "D0001",
      quantity: 1,
    });
    const [viewed, isolated] = await Promise.all([
      success(client, "view_cart", cartOutput),
      withClient(urls.mcp, allergenToken, (differentUser) =>
        success(differentUser, "view_cart", cartOutput),
      ),
    ]);
    check(
      isolated.items.length === 0,
      "Concurrent MCP clients did not get isolated carts.",
    );
    const item = viewed.items.find(({ dish_id }) => dish_id === "D0001");
    check(
      item?.quantity === 1 &&
        item.unit_price_inr === dish.price_inr &&
        added.total_inr === viewed.total_inr,
      "Cart quantity or catalogue price did not match.",
    );
    const removed = await success(client, "add_to_cart", cartOutput, {
      operation: "remove",
      dish_id: "D0001",
    });
    check(
      removed.items.length === 0,
      "The optional cart remove operation did not clear the line.",
    );
    await success(client, "add_to_cart", cartOutput, {
      dish_id: "D0001",
      quantity: 1,
    });
    announce(
      "Official SDK initialized and verified all eight tools, search, menu and cart.",
    );

    const preview = await success(client, "preview_order", previewOutput);
    check(
      preview.restaurant.restaurant_id === "R001" &&
        preview.total_inr === viewed.total_inr,
      "The preview did not match the cart.",
    );
    await rejection(
      client,
      "place_order",
      { confirmation_id: randomBytes(32).toString("base64url") },
      "CONFIRMATION_INVALID",
    );
    const approval = { confirmation_id: preview.confirmation_id };
    const order = await success(client, "place_order", placeOutput, approval);
    check(
      order.status === "PLACED" && order.total_inr === preview.total_inr,
      "Confirmed placement did not create the expected order.",
    );
    await rejection(client, "place_order", approval, "CONFIRMATION_INVALID");
    const tracked = await success(client, "track_order", orderOutput, {
      order_id: order.order_id,
    });
    check(
      tracked.order_id === order.order_id &&
        tracked.total_inr === order.total_inr,
      "Order tracking returned an unexpected order.",
    );
    const cancelled = await success(client, "cancel_order", orderOutput, {
      order_id: order.order_id,
    });
    check(
      cancelled.status === "CANCELLED",
      "Early cancellation did not take effect.",
    );
    const final = await success(client, "track_order", orderOutput, {
      order_id: order.order_id,
    });
    check(final.status === "CANCELLED", "Cancellation did not persist.");
    announce(
      "Preview, forged-confirmation rejection, placement, replay rejection, tracking and cancellation passed.",
    );
    return { peanutDishId: peanutDish.dish_id, orderId: order.order_id };
  });

  await withClient(urls.mcp, allergenToken, async (client) => {
    const menu = await success(client, "get_menu", menuOutput, {
      restaurant_id: "R001",
      limit: 50,
    });
    check(
      !containsDish(menu.dishes, evidence.peanutDishId),
      "The peanut dish remained visible to the excluded profile.",
    );
    await rejection(
      client,
      "add_to_cart",
      { dish_id: evidence.peanutDishId, quantity: 1 },
      "ALLERGEN_CONFLICT",
    );
    await rejection(
      client,
      "track_order",
      { order_id: evidence.orderId },
      "ORDER_NOT_FOUND",
    );
    check(
      (await success(client, "view_cart", cartOutput)).items.length === 0,
      "A rejected allergen edit changed the cart.",
    );
  });

  const jainToken = await mintEvalToken(urls.eval, "jain", []);
  await withClient(urls.mcp, jainToken, async (client) => {
    const menu = await success(client, "get_menu", menuOutput, {
      restaurant_id: "R001",
      limit: 50,
    });
    check(
      !containsDish(menu.dishes, "D0001"),
      "D0001 remained visible to the Jain profile.",
    );
    await rejection(
      client,
      "add_to_cart",
      { dish_id: "D0001", quantity: 1 },
      "DIET_CONFLICT",
    );
  });
  announce(
    "Peanut exclusion, Jain restriction and cross-user order isolation passed.",
  );
}
