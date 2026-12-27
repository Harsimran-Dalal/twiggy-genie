import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import {
  cartOutput,
  orderOutput,
  previewOutput,
} from "../src/lib/commerce/output";
import { McpSmokeError, runMcpSmoke } from "./mcp-smoke";

class VerificationError extends Error {}
function check(value: unknown, description: string): asserts value {
  if (!value) throw new VerificationError(description);
}
const loopback = (url: URL) =>
  ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
const json = { "Content-Type": "application/json" };

function target(value: string) {
  const url = URL.parse(value);
  check(
    url &&
      (url.protocol === "https:" ||
        (url.protocol === "http:" && loopback(url))) &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password,
    "Supply a canonical HTTPS origin or a loopback HTTP origin.",
  );
  return url;
}

async function request(
  base: URL,
  path: string,
  status: number,
  options?: RequestInit,
  timeout = 15_000,
) {
  const response = await fetch(new URL(path, base), {
    ...options,
    signal: AbortSignal.timeout(timeout),
    redirect: "manual",
  }).catch(() => {
    throw new VerificationError(
      `${path} did not respond within the request window.`,
    );
  });
  check(
    response.status === status,
    `${path} returned HTTP ${response.status}; expected ${status}.`,
  );
  return response;
}

async function body<T extends z.ZodType>(response: Response, schema: T) {
  check(
    response.headers.get("content-type")?.startsWith("application/json"),
    "An API response did not use JSON.",
  );
  const result = schema.safeParse(await response.json().catch(() => undefined));
  check(result.success, "An API response did not match its expected contract.");
  return result.data;
}

async function publicChecks(base: URL) {
  const landing = await request(base, "/", 200);
  check(
    (await landing.text()).includes("Twiggy Genie"),
    "Landing response did not identify Twiggy Genie.",
  );
  const health = z.strictObject({ status: z.literal("ok") });
  await body(await request(base, "/healthz", 200), health);
  const rpc = z.object({
    jsonrpc: z.literal("2.0"),
    error: z.object({ code: z.number() }),
  });
  for (const method of ["GET", "POST", "OPTIONS"]) {
    const reply = await request(base, "/mcp", 401, { method });
    check(
      reply.headers.get("www-authenticate") === "Bearer",
      "MCP did not challenge for a bearer token.",
    );
    await body(reply, rpc);
  }
  await body(
    await request(base, "/api/chat", 401, {
      method: "POST",
      headers: { ...json, Origin: base.origin },
      body: JSON.stringify({
        conversation_id: randomUUID(),
        turn_id: randomUUID(),
        message: "What's my total?",
      }),
    }),
    z.object({ error: z.object({ code: z.literal("UNAUTHENTICATED") }) }),
  );
  console.log(
    "Landing, liveness, anonymous chat denial and MCP JSON bearer challenge passed.",
  );
}

async function orderStream(
  base: URL,
  orderId: string,
  headers: HeadersInit,
  untilReconnect = false,
) {
  const response = await request(
    base,
    `/api/orders/${orderId}/events`,
    200,
    { headers },
    26_000,
  );
  check(
    response.headers.get("content-type")?.startsWith("text/event-stream") &&
      response.body,
    "Order events did not stream.",
  );
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let stream = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      stream += value;
      if (!untilReconnect && stream.includes("\n\n")) break;
      check(
        stream.length < 100_000,
        "Order stream exceeded the verification buffer.",
      );
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const match = /event: status\ndata: ([^\n]+)/.exec(stream);
  const parsed = orderOutput.safeParse(
    match ? JSON.parse(match[1]) : undefined,
  );
  check(
    parsed.success && parsed.data.order_id === orderId,
    "SSE did not send the current owned order.",
  );
  if (untilReconnect)
    check(
      stream.includes("event: reconnect"),
      "The bounded SSE window did not ask the client to reconnect.",
    );
  return parsed.data;
}

async function exercise(base: URL, restart?: () => Promise<void>) {
  await runMcpSmoke(base.origin, console.log);

  const write = { ...json, Origin: base.origin };
  const post = (data: unknown, headers: HeadersInit = write) => ({
    method: "POST",
    headers,
    body: JSON.stringify(data),
  });
  const signup = await request(
    base,
    "/api/auth/signup",
    201,
    post({
      email: `deploy-check-${randomUUID()}@example.test`,
      password: randomUUID(),
      name: "Deployment Check",
      city: "Bengaluru",
      diet: "veg",
    }),
  );
  const rawCookie = signup.headers.get("set-cookie") ?? "";
  check(
    /;\s*httponly\b/i.test(rawCookie) &&
      /;\s*samesite=lax\b/i.test(rawCookie) &&
      (base.protocol !== "https:" ||
        (rawCookie.startsWith("__Host-") && /;\s*secure\b/i.test(rawCookie))),
    "Signup did not set the expected session cookie attributes.",
  );
  await signup.body?.cancel();
  const headers = { ...write, Cookie: rawCookie.split(";")[0] };
  const profile = await request(base, "/api/profile", 200, {
    ...post(
      {
        address: "Simulator verification address",
        latitude: 12.9716,
        longitude: 77.5946,
        budget: 500,
      },
      headers,
    ),
    method: "PATCH",
  });
  await profile.body?.cancel();

  const conversation_id = randomUUID();
  const turn = async (message: string) => {
    const chat = await request(
      base,
      "/api/chat",
      200,
      post({ conversation_id, turn_id: randomUUID(), message }, headers),
      50_000,
    );
    check(
      chat.headers.get("content-type")?.startsWith("text/event-stream"),
      "Authenticated chat did not return an event stream.",
    );
    const stream = await chat.text();
    check(
      !stream.includes("event: error") &&
        ["tool_start", "tool_result", "cart_update", "done"].every((event) =>
          stream.includes("event: " + event + "\n"),
        ),
      "Chat did not stream successful MCP, cart and completion events.",
    );
  };
  const cart = async () =>
    body(
      await request(base, "/api/commerce/cart", 200, { headers }),
      cartOutput,
    );
  const hasDish = (current: Awaited<ReturnType<typeof cart>>) =>
    current.items.some(
      (item) => item.dish_id === "D0001" && item.quantity === 1,
    );
  await turn("Add D0001");
  check(
    hasDish(await cart()),
    "Genie did not persist the selected catalogue dish.",
  );
  if (restart) {
    await restart();
    check(
      hasDish(await cart()),
      "The browser session or cart did not survive a cold application restart.",
    );
    await turn("What's my total?");
    console.log(
      "Website session, cart and Genie conversation survived a cold process restart.",
    );
  }

  const preview = await body(
    await request(
      base,
      "/api/commerce/checkout/preview",
      200,
      post({}, headers),
    ),
    previewOutput,
  );
  const order = await body(
    await request(
      base,
      "/api/commerce/checkout/place",
      200,
      post({ confirmation_id: preview.confirmation_id }, headers),
    ),
    orderOutput,
  );
  check(
    order.status === "PLACED" && order.total_inr === preview.total_inr,
    "Checkout did not persist the confirmed quote.",
  );
  await orderStream(base, order.order_id, headers, true);
  if (restart) await restart();
  // ACCEPTED is derived from the stored timestamp even if no process ran at that point.
  await delay(Math.max(0, Date.parse(order.placed_at) + 31_000 - Date.now()));
  const resumed = await orderStream(base, order.order_id, headers);
  check(
    resumed.status === "ACCEPTED",
    "Reconnected SSE did not reflect elapsed order time.",
  );
  const path = `/api/orders/${order.order_id}`;
  const tracked = await body(
    await request(base, path, 200, { headers }),
    orderOutput,
  );
  check(
    tracked.status === resumed.status &&
      tracked.total_inr === order.total_inr &&
      (await cart()).items.length === 0,
    "REST polling, checkout cart or persisted order disagreed with SSE.",
  );
  const cancelled = await body(
    await request(base, path, 200, { ...post({}, headers), method: "DELETE" }),
    orderOutput,
  );
  check(
    cancelled.status === "CANCELLED",
    "Verifier could not cancel its simulated order.",
  );
  const logout = await request(
    base,
    "/api/auth/logout",
    200,
    post({}, headers),
  );
  await logout.body?.cancel();
  await request(base, "/api/commerce/cart", 401, { headers });
  console.log(
    "Authenticated chat, persisted order, timed SSE reconnect, REST polling and logout passed.",
  );
}

async function verifyLocalBuild(
  base: URL,
  run: (restart: () => Promise<void>) => Promise<void>,
) {
  const database = URL.parse(process.env.DATABASE_URL ?? "");
  check(
    base.protocol === "http:" &&
      loopback(base) &&
      base.port &&
      database &&
      /^postgres(?:ql)?:$/.test(database.protocol) &&
      loopback(database) &&
      process.env.TWIGGY_VERIFY_DISPOSABLE === "1" &&
      !process.env.VERCEL,
    "Cold-start verification requires explicit opt-in and a disposable loopback database and app port.",
  );
  let app: ChildProcess | undefined;
  const stop = async () => {
    if (!app?.pid || app.exitCode !== null || app.signalCode !== null) return;
    const exited = once(app, "exit");
    app.kill();
    await exited;
  };
  const boot = async () => {
    const occupied = await fetch(new URL("/healthz", base), {
      signal: AbortSignal.timeout(1000),
    }).then(
      () => true,
      () => false,
    );
    check(!occupied, "Choose an unused port for the cold-start verifier.");
    app = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        base.hostname,
        "--port",
        base.port,
      ],
      {
        env: { ...process.env, APP_ORIGIN: base.origin },
        stdio: "ignore",
        windowsHide: true,
      },
    );
    let failed = false;
    app.once("error", () => {
      failed = true;
    });
    for (let attempt = 0; attempt < 60; attempt++) {
      if (failed || app.exitCode !== null) break;
      try {
        await body(
          await request(base, "/healthz", 200, undefined, 1000),
          z.object({ status: z.literal("ok") }),
        );
        return;
      } catch {
        await delay(250);
      }
    }
    throw new VerificationError("The local production build did not start.");
  };
  try {
    await boot();
    await run(async () => {
      await stop();
      await boot();
    });
  } finally {
    await stop();
  }
}

try {
  const [value = "http://127.0.0.1:4317", ...flags] = process.argv.slice(2);
  check(
    flags.every((flag) => flag === "--exercise" || flag === "--local-build"),
    "Usage: npm run verify:deploy -- ORIGIN [--exercise] [--local-build]",
  );
  const base = target(value);
  const local = flags.includes("--local-build");
  const run = async (restart?: () => Promise<void>) => {
    await publicChecks(base);
    if (flags.includes("--exercise")) await exercise(base, restart);
  };
  if (local) {
    check(flags.includes("--exercise"), "--local-build requires --exercise.");
    await verifyLocalBuild(base, run);
  } else await run();
  console.log("Deployment verification passed.");
} catch (error) {
  console.error(
    error instanceof VerificationError || error instanceof McpSmokeError
      ? error.message
      : "Deployment verification failed while interpreting an endpoint response.",
  );
  process.exitCode = 1;
}
