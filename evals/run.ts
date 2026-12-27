import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { setTimeout } from "node:timers/promises";
import nextEnv from "@next/env";
import { Pool } from "pg";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { z } from "zod";
import { cartOutput } from "../src/lib/commerce/output";
import type { GenieEvent } from "../src/types/genie";
import { loadDataset, type Intent } from "./fixtures/dataset";
import {
  grade,
  type Observation,
  type ToolEvidence,
  type ObservedOrder,
} from "./assertions";
import type { Result } from "./metrics";

export type Checkpoint = {
  version: 2;
  digest: string;
  run: string;
  history: Result[];
};
const data = loadDataset();
const live = process.argv.includes("--live");
if (!live) {
  const named = [...data.restaurants.values()].filter(
    (r) => r.name.toLowerCase() === "spice house 7",
  );
  console.log(
    `Validated ${data.intents.length} original rows across ${new Set(data.intents.map((i) => i.profile.city)).size} cities and ${new Set(data.intents.map((i) => i.text)).size} request texts.`,
  );
  console.log(
    "Intent 6 archive match count:",
    named.length,
    "| R007:",
    data.restaurants.get("R007")?.name,
  );
} else {
  await run();
}
function option(key: string, fallback: string) {
  const value = process.argv.find((arg) => arg.startsWith(key + "="));
  return value?.slice(key.length + 1) ?? fallback;
}
function fail(code: string): never {
  throw new Error(code);
}
async function run() {
  nextEnv.loadEnvConfig(process.cwd());
  const origin = new URL(
    process.env.TWIGGY_EVAL_ORIGIN ?? "http://127.0.0.1:4328",
  );
  const db = process.env.TWIGGY_EVAL_DB_URL;
  const key = process.env.TWIGGY_EVAL_CHAT_KEY;
  const isLoopback = (url: URL) =>
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    !isLoopback(origin) ||
    !db ||
    !isLoopback(new URL(db)) ||
    !key ||
    key.length < 32
  )
    fail(
      "Use an isolated loopback app and database with TWIGGY_EVAL_CHAT_KEY and TWIGGY_EVAL_DB_URL",
    );
  const name = option("--run", "official");
  if (!/^[a-z0-9-]{1,64}$/.test(name)) fail("Invalid run name");
  const only = option("--case", "").split(",").filter(Boolean);
  if (only.some((id) => !data.intents.some((row) => String(row.id) === id)))
    fail("Unknown intent ID");
  const after = Number(option("--after", "0"));
  const count = Number(option("--max", "40"));
  const pauseMs = Number(option("--delay", "1500"));
  if (
    !Number.isSafeInteger(after) ||
    after < 0 ||
    after >= 40 ||
    !Number.isSafeInteger(count) ||
    count < 1 ||
    count > 40 ||
    !Number.isSafeInteger(pauseMs) ||
    pauseMs < 0 ||
    pauseMs > 120000
  )
    fail("Invalid case count or delay");
  mkdirSync("evals/results", { recursive: true });
  const path = `evals/results/${name}.json`;
  let checkpoint: Checkpoint = {
    version: 2,
    digest: data.digest,
    run: name,
    history: [],
  };
  try {
    checkpoint = JSON.parse(readFileSync(path, "utf8")) as Checkpoint;
    if (
      checkpoint.version !== 2 ||
      checkpoint.digest !== data.digest ||
      checkpoint.run !== name
    )
      fail("Checkpoint does not match this dataset");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const latest = new Map(checkpoint.history.map((r) => [r.id, r]));
  const candidates = data.intents.filter(
    (row) => row.id > after && (!only.length || only.includes(String(row.id))),
  );
  if (!candidates.length) fail("Unknown intent ID");
  const pool = new Pool({
    connectionString: db,
    max: 1,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
  });
  try {
    for (const row of candidates
      .filter((row) => {
        const status = latest.get(row.id)?.outcome;
        return (
          !status ||
          status === "incomplete" ||
          (status === "failed" && process.argv.includes("--retry-failed"))
        );
      })
      .slice(0, count)) {
      const result = await execute(origin.origin, key, pool, row);
      checkpoint.history.push(result);
      const staged = path + "." + randomUUID() + ".tmp";
      writeFileSync(staged, JSON.stringify(checkpoint, null, 2) + "\n");
      renameSync(staged, path);
      console.log("Intent", row.id, result.outcome, result.reason ?? "");
      if (result.reason === "QUOTA") break;
      if (
        [
          "CHAT_HTTP_401",
          "CHAT_HTTP_403",
          "ISOLATION_CHECK_FAILED",
          "TOKEN_HTTP_500",
          "INFRASTRUCTURE",
        ].includes(result.reason ?? "")
      )
        break;
      await setTimeout(pauseMs);
    }
  } finally {
    await pool.end();
  }
}
async function evaluateStream(
  response: Response,
  record: (event: GenieEvent) => void,
) {
  if (!response.ok || !response.body) fail("CHAT_HTTP_" + response.status);
  if (!response.headers.get("content-type")?.startsWith("text/event-stream"))
    fail("CHAT_NOT_SSE");
  let buffer = "";
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      buffer += part.value;
      if (buffer.length > 500000) fail("INVALID_EVENT_SIZE");
      let delimiter = buffer.indexOf("\n\n");
      while (delimiter !== -1) {
        const frame = buffer.slice(0, delimiter);
        buffer = buffer.slice(delimiter + 2);
        const line = frame
          .split("\n")
          .find((line) => line.startsWith("data: "));
        if (line) record(JSON.parse(line.slice(6)) as GenieEvent);
        delimiter = buffer.indexOf("\n\n");
      }
    }
    if (buffer.trim()) fail("INCOMPLETE_EVENT");
  } finally {
    await reader.cancel().catch(() => {});
  }
}

async function execute(
  base: string,
  key: string,
  pool: Pool,
  row: Intent,
): Promise<Result> {
  const conversation = randomUUID();
  const result: Result = {
    id: row.id,
    finishedAt: "",
    outcome: "incomplete",
    latencyMs: null,
    tools: [],
    attempts: [],
  };
  const cards: Observation["cards"] = [];
  const previews: Observation["previews"] = [];
  const starts = new Map<number, ToolEvidence>();
  let answer = "",
    owner = "",
    chatError: string | undefined;
  let emittedToolCount = 0,
    done = false;
  let tracked = false;
  try {
    const tokenResponse = await fetch(base + "/api/eval/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(row.profile),
      signal: AbortSignal.timeout(10000),
    });
    if (!tokenResponse.ok) fail("TOKEN_HTTP_" + tokenResponse.status);
    const { token } = z
      .strictObject({ token: z.string().regex(/^[a-zA-Z0-9_-]{43}$/) })
      .parse(await tokenResponse.json());
    const subject = await pool.query<{ user_id: string; budget_paise: number }>(
      "select t.user_id, p.budget_paise from api_tokens t join user_profiles p on p.user_id = t.user_id where t.scope = 'evaluation' and t.token_digest = $1",
      [createHash("sha256").update(token).digest("hex")],
    );
    owner = subject.rows[0]?.user_id ?? "";
    if (
      !owner ||
      subject.rows[0].budget_paise !== Math.round(row.profile.budget * 100)
    )
      fail("ISOLATION_CHECK_FAILED");
    const headers = { Authorization: "Bearer " + token };
    const start = performance.now();
    const response = await fetch(base + "/api/chat", {
      method: "POST",
      headers: {
        ...headers,
        Origin: base,
        "Content-Type": "application/json",
        "x-twiggy-eval-key": key,
      },
      body: JSON.stringify({
        conversation_id: conversation,
        turn_id: randomUUID(),
        message: row.text,
      }),
      signal: AbortSignal.timeout(58000),
    });
    try {
      await evaluateStream(response, (event) => {
        if (event.type === "text_delta") answer += event.delta;
        if (event.type === "recommendations") cards.push(...event.dishes);
        if (event.type === "preview") previews.push(event.quote);
        if (event.type === "error") chatError = event.code;
        if (event.type === "tool_start")
          starts.set(event.actionId, {
            name: event.name,
            status: "started",
            code: null,
            latencyMs: null,
          });
        if (event.type === "tool_result")
          starts.set(event.actionId, {
            name: event.name,
            status: event.ok ? "succeeded" : "failed",
            code: event.code ?? null,
            latencyMs: event.latencyMs,
          });
        if (event.type === "done") {
          if (event.conversation_id !== conversation)
            fail("ISOLATION_CHECK_FAILED");
          done = true;
          emittedToolCount = event.toolCalls;
          result.attempts = event.attempts;
          result.state = event.state;
        }
      });
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (!/^CHAT_HTTP_\d{3}$/.test(code)) chatError = "STREAM_INTERRUPTED";
      else chatError = code;
    }
    result.latencyMs = Math.round(performance.now() - start);
    const trace = await pool.query<ToolEvidence>(
      'select tool_name as name, status, error_code as code, duration_ms as "latencyMs" from tool_executions where user_id = $1 and conversation_id = $2 order by started_at, id',
      [owner, conversation],
    );
    result.tools = trace.rows.length ? trace.rows : [...starts.values()];
    const status = await pool.query<ObservedOrder>(
      "select o.total_paise::float8 / 100 as total, coalesce(json_agg(json_build_object('dish_id', i.dish_id, 'quantity', i.quantity)) filter (where i.dish_id is not null), '[]') as items from orders o left join order_items i on i.order_id = o.id where o.user_id = $1 group by o.id",
      [owner],
    );
    result.orderCount = status.rowCount ?? 0;
    const client = new Client({ name: "twiggy-eval-audit", version: "1.0.0" });
    const transport = new StreamableHTTPClientTransport(
      new URL(base + "/mcp"),
      { requestInit: { headers } },
    );
    try {
      await client.connect(transport, { timeout: 8000 });
      const wire = await client.callTool(
        { name: "view_cart", arguments: {} },
        undefined,
        { timeout: 8000 },
      );
      if (wire.isError) fail("CART_AUDIT_FAILED");
      const cart = cartOutput.parse(wire.structuredContent);
      result.cartTotal = cart.total_inr;
      result.dishes = [...new Set(cards.map((card) => card.dish_id))];
      const evidence = {
        state: result.state ?? "IDLE",
        text: answer,
        tools: result.tools,
        emittedToolCount,
        cart,
        orders: status.rows,
        cards,
        previews,
        attempts: result.attempts,
        latencyMs: result.latencyMs,
      };
      result.assessment = grade(data, row, evidence);
      tracked =
        trace.rows.length === emittedToolCount &&
        starts.size === emittedToolCount &&
        result.tools.every((t) => t.status !== "started");
    } finally {
      await client.close().catch(() => {});
    }
    if (chatError || !done || !tracked) {
      const recoverable =
        !chatError ||
        /AI_UNAVAILABLE|GENIE_UNAVAILABLE|TURN_INTERRUPTED|STREAM_INTERRUPTED/.test(
          chatError,
        );
      if (recoverable || /^CHAT_HTTP_/.test(chatError ?? "")) {
        result.reason =
          result.attempts.at(-1)?.failure === "quota"
            ? "QUOTA"
            : (chatError ?? "TRACE_INCOMPLETE");
        return result;
      }
      result.assessment!.unmet.push("Chat returned " + chatError);
      result.assessment!.passed = false;
    }
    result.outcome = result.assessment?.passed ? "passed" : "failed";
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    result.reason =
      /^(?:TOKEN_HTTP_\d{3}|ISOLATION_CHECK_FAILED|CART_AUDIT_FAILED)$/.test(
        code,
      )
        ? code
        : "INFRASTRUCTURE";
    if (result.reason === "TOKEN_HTTP_429") result.reason = "QUOTA";
  } finally {
    result.finishedAt = new Date().toISOString();
  }
  return result;
}
