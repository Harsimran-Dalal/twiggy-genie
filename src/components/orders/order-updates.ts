import { z } from "zod";
import { orderOutput } from "@/lib/commerce/output";

export type OrderView = z.output<typeof orderOutput>;
export const terminalOrder = ({ status }: OrderView) =>
  status === "DELIVERED" || status === "CANCELLED";

export function watchOrder(
  initial: OrderView,
  options: {
    update: (order: OrderView) => void;
    connection: (mode: "live" | "polling" | "connecting") => void;
    unavailable: () => void;
  },
) {
  const visibilityDocument =
    typeof document === "undefined" ? undefined : document;
  const endpoint = `/api/orders/${initial.order_id}`;
  const lifetime = new AbortController();
  let source: EventSource | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let latest = initial;
  let pollCount = 0;

  function closeSource() {
    source?.close();
    source = undefined;
  }
  function dispose() {
    lifetime.abort();
    clearTimeout(timer);
    closeSource();
    visibilityDocument?.removeEventListener("visibilitychange", visibility);
  }
  function schedule(next: () => void, milliseconds: number) {
    clearTimeout(timer);
    if (!lifetime.signal.aborted && !visibilityDocument?.hidden)
      timer = setTimeout(next, milliseconds);
  }
  function deny() {
    dispose();
    options.unavailable();
  }
  function update(order: OrderView) {
    if (
      lifetime.signal.aborted ||
      order.order_id !== initial.order_id ||
      order.updated_at < latest.updated_at
    )
      return;
    latest = order;
    options.update(order);
    if (terminalOrder(order)) dispose();
  }
  async function poll() {
    if (lifetime.signal.aborted) return;
    try {
      const response = await fetch(endpoint, {
        cache: "no-store",
        signal: lifetime.signal,
      });
      if (lifetime.signal.aborted) return;
      if (response.status === 401 || response.status === 404) {
        deny();
        return;
      }
      if (response.ok) {
        const parsed = orderOutput.safeParse(await response.json());
        if (parsed.success) update(parsed.data);
      }
    } catch {
      // Reconnect below after transient request failures.
    }
    pollCount += 1;
    schedule(
      typeof EventSource !== "undefined" && pollCount >= 3 ? connect : poll,
      4_000,
    );
  }
  function fallback() {
    closeSource();
    options.connection("polling");
    pollCount = 0;
    schedule(poll, 0);
  }
  function connect() {
    if (lifetime.signal.aborted || visibilityDocument?.hidden) return;
    if (typeof EventSource === "undefined") {
      fallback();
      return;
    }
    options.connection("connecting");
    let current: EventSource;
    try {
      current = new EventSource(`${endpoint}/events`);
    } catch {
      fallback();
      return;
    }
    source = current;
    current.onopen = () => {
      if (source === current) options.connection("live");
    };
    current.addEventListener("status", (event) => {
      if (source !== current) return;
      try {
        const parsed = orderOutput.safeParse(JSON.parse(event.data));
        if (parsed.success) update(parsed.data);
        else fallback();
      } catch {
        fallback();
      }
    });
    current.addEventListener("reconnect", () => {
      if (source !== current) return;
      closeSource();
      options.connection("connecting");
      schedule(connect, 750);
    });
    current.addEventListener("poll", () => {
      if (source === current) fallback();
    });
    current.addEventListener("access-ended", () => {
      if (source === current) deny();
    });
    current.onerror = () => {
      if (source === current) fallback();
    };
  }

  function visibility() {
    if (visibilityDocument?.hidden) {
      clearTimeout(timer);
      closeSource();
    } else connect();
  }
  if (!terminalOrder(initial)) {
    visibilityDocument?.addEventListener("visibilitychange", visibility);
    connect();
  }
  return dispose;
}
