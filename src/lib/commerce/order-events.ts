import "server-only";
import { setTimeout as delay } from "node:timers/promises";
import { ApiError } from "@/lib/errors";
import { log } from "@/lib/logger";
import type { z } from "zod";
import type { orderOutput } from "./output";

type OrderView = z.output<typeof orderOutput>;
const terminal = (state: OrderView) =>
  state.status === "DELIVERED" || state.status === "CANCELLED";

export function orderEventStream(
  initial: OrderView,
  refresh: () => Promise<OrderView>,
  signal: AbortSignal,
  { windowMs = 20_000, pollMs = 3_000 } = {},
) {
  const encoder = new TextEncoder();
  const lifetime = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let lastStatus = initial.status;
  let ended = false;
  let controller: ReadableStreamDefaultController<Uint8Array>;

  const event = (name: string, data: OrderView | null = null) => {
    controller.enqueue(
      encoder.encode(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`),
    );
  };
  function cleanup() {
    if (ended) return false;
    ended = true;
    clearTimeout(timeout);
    signal.removeEventListener("abort", stop);
    lifetime.abort();
    return true;
  }
  function finish(notice?: string) {
    if (!cleanup()) return;
    if (notice) event(notice);
    controller.close();
  }
  function stop() {
    finish();
  }

  return new ReadableStream<Uint8Array>({
    start(stream) {
      controller = stream;
      if (signal.aborted) {
        stop();
        return;
      }
      signal.addEventListener("abort", stop, { once: true });
      event("status", initial);
      if (terminal(initial)) {
        finish();
        return;
      }
      timeout = setTimeout(() => finish("reconnect"), windowMs);
    },
    async pull() {
      if (ended) return;
      try {
        await delay(pollMs, undefined, { signal: lifetime.signal });
        if (ended) return;
        const next = await refresh();
        if (ended) return;
        if (next.status !== lastStatus) {
          lastStatus = next.status;
          event("status", next);
        } else {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        }
        if (terminal(next)) finish();
      } catch (error) {
        if (ended) return;
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.status === 404)
        ) {
          finish("access-ended");
        } else {
          log("warn", "orders.stream_refresh_failed");
          finish("poll");
        }
      }
    },
    cancel() {
      cleanup();
    },
  });
}
