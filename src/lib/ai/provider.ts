import "server-only";
import { APICallError, stepCountIs, streamText, tool } from "ai";
import { getGenieModel } from "./models";
import { menuInput, noInput, searchInput } from "@/lib/validators/commerce";
import type { Attempt, HistoryEntry, ProviderName, Usage } from "@/types/genie";
import type { GenieMcp, ModelTool } from "./mcp-client";

export const configuredModels = {
  gemini: "gemini-3.1-flash-lite",
  openrouter: "openrouter/free",
} as const;
export type ProviderContext = {
  instructions: string;
  messages: HistoryEntry[];
  descriptions: GenieMcp["descriptions"];
  signal: AbortSignal;
  execute(name: ModelTool, args: Record<string, unknown>): Promise<unknown>;
  text(delta: string): void;
  request(): void;
  actualModel(model: string): void;
  usage(data: Usage): void;
};
export type Provider = (
  name: ProviderName,
  options: ProviderContext,
) => Promise<void>;

export const streamProvider: Provider = async (name, ctx) => {
  const result = streamText({
    model: getGenieModel(name),
    instructions: ctx.instructions,
    messages: ctx.messages,
    tools: {
      search_restaurants: tool({
        description: ctx.descriptions.search_restaurants,
        inputSchema: searchInput.omit({
          city: true,
          availability: true,
          offset: true,
        }),
        execute: (args) => ctx.execute("search_restaurants", args),
      }),
      get_menu: tool({
        description: ctx.descriptions.get_menu,
        inputSchema: menuInput.omit({
          city: true,
          availability: true,
          offset: true,
        }),
        execute: (args) => ctx.execute("get_menu", args),
      }),
      view_cart: tool({
        description: ctx.descriptions.view_cart,
        inputSchema: noInput,
        execute: (args) => ctx.execute("view_cart", args),
      }),
    },
    maxRetries: 0,
    streamRetries: 0,
    stopWhen: stepCountIs(3),
    maxOutputTokens: 500,
    abortSignal: ctx.signal,
    onError: () => {},
    onLanguageModelCallStart: ctx.request,
  });
  for await (const part of result.fullStream) {
    if (part.type === "text-delta") ctx.text(part.text);
    if (part.type === "finish-step" && part.response.modelId)
      ctx.actualModel(part.response.modelId);
    if (part.type === "finish") {
      const usage = part.totalUsage;
      ctx.usage({
        input: usage.inputTokens ?? null,
        output: usage.outputTokens ?? null,
        cached: usage.inputTokenDetails.cacheReadTokens ?? null,
      });
    }
    if (part.type === "error") throw part.error;
    if (part.type === "abort") ctx.signal.throwIfAborted();
  }
};

function transient(error: unknown) {
  if (APICallError.isInstance(error)) {
    const status = error.statusCode;
    return (
      status === 429 ||
      status === 408 ||
      (status !== undefined && status >= 500 && status < 600) ||
      (status === undefined && error.isRetryable)
    );
  }
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" ||
      (error instanceof TypeError &&
        /fetch failed|network error/i.test(error.message)))
  );
}

export async function askProviders(
  provider: Provider,
  context: Omit<
    ProviderContext,
    "request" | "actualModel" | "usage" | "text"
  > & {
    text(delta: string): boolean;
    beginAttempt?(name: ProviderName): void;
  },
  attempts: Attempt[],
  attemptMs = 14_000,
) {
  let visibleOrTool = false;
  for (const name of ["gemini", "openrouter"] as const) {
    const started = performance.now();
    const deadline = AbortSignal.timeout(attemptMs);
    const signal = AbortSignal.any([context.signal, deadline]);
    const entry: Attempt = {
      provider: name,
      configuredModel: configuredModels[name],
      actualModel: null,
      latencyMs: 0,
      firstTextMs: null,
      requests: 0,
      outcome: "failed",
      usage: null,
    };
    attempts.push(entry);
    try {
      signal.throwIfAborted();
      context.beginAttempt?.(name);
      await provider(name, {
        ...context,
        signal,
        execute: (toolName, args) => {
          signal.throwIfAborted();
          visibleOrTool = true;
          return context.execute(toolName, args);
        },
        text: (delta) => {
          signal.throwIfAborted();
          if (!delta) return;
          entry.firstTextMs ??= Math.round(performance.now() - started);
          if (context.text(delta)) visibleOrTool = true;
        },
        request: () => {
          entry.requests += 1;
        },
        actualModel: (model) => {
          if (
            /^[a-z0-9._:-]+(?:\/[a-z0-9._:-]+)?$/i.test(model) &&
            model.length <= 120
          )
            entry.actualModel = model;
        },
        usage: (usage) => {
          entry.usage = usage;
        },
      });
      signal.throwIfAborted();
      entry.outcome = "completed";
      return;
    } catch (error) {
      entry.failure = deadline.aborted
        ? "timeout"
        : APICallError.isInstance(error) && error.statusCode === 429
          ? "quota"
          : transient(error)
            ? "transient"
            : "rejected";
      if (
        name !== "gemini" ||
        visibleOrTool ||
        context.signal.aborted ||
        (!deadline.aborted && !transient(error))
      )
        throw error;
    } finally {
      entry.latencyMs = Math.round(performance.now() - started);
    }
  }
}
