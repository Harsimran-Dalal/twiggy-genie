"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cartOutput, commerceErrorOutput } from "@/lib/commerce/output";
import type { CartInput } from "@/lib/validators/commerce";
import type { Cart } from "@/types/genie";

const signalName = "twiggy-cart-changed";
let inFlight: Promise<Cart> | undefined;
let changed = false;
export function forgetCartRequest() {
  inFlight = undefined;
}
export function readCartSnapshot() {
  if (inFlight) return inFlight;
  const request = fetch("/api/commerce/cart", { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) throw new Error("The cart could not be read.");
      return cartOutput.parse(await response.json());
    })
    .finally(() => {
      if (inFlight === request) inFlight = undefined;
    });
  inFlight = request;
  return request;
}
export function announceCart(cart?: Cart) {
  changed = true;
  inFlight = undefined;
  window.dispatchEvent(new CustomEvent(signalName, { detail: cart }));
  try {
    const channel = new BroadcastChannel(signalName);
    channel.postMessage("changed");
    channel.close();
  } catch {
    /* Focus still revalidates. */
  }
}
export function listenCart(listener: (cart?: Cart) => void) {
  let channel: BroadcastChannel | undefined;
  const external = () => {
    changed = true;
    inFlight = undefined;
    listener();
  };
  const local = (event: Event) =>
    listener((event as CustomEvent<Cart | undefined>).detail);
  const focus = () => listener();
  try {
    channel = new BroadcastChannel(signalName);
    channel.addEventListener("message", external);
  } catch {}
  window.addEventListener(signalName, local);
  window.addEventListener("focus", focus);
  return () => {
    channel?.close();
    window.removeEventListener(signalName, local);
    window.removeEventListener("focus", focus);
  };
}

export async function mutateCart(input: CartInput) {
  const response = await fetch("/api/commerce/cart", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data: unknown = await response.json();
  if (!response.ok)
    throw new Error(
      commerceErrorOutput.safeParse(data).data?.error.message ??
        "The cart could not be updated.",
    );
  return cartOutput.parse(data);
}

export function useCart(initial: Cart) {
  const [cart, setCart] = useState(initial);
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState("");
  const busy = useRef(false);
  const readSequence = useRef(0);

  const refresh = useCallback(async () => {
    const sequence = ++readSequence.current;
    try {
      const latest = await readCartSnapshot();
      if (sequence === readSequence.current) setCart(latest);
    } catch {
      // Keep the last known cart available for inspection.
    }
  }, []);

  const accept = useCallback((updated: Cart) => {
    readSequence.current += 1;
    setCart(updated);
    announceCart(updated);
  }, []);

  useEffect(() => {
    const stop = listenCart((updated) => {
      if (updated) {
        readSequence.current++;
        setCart(updated);
      } else void refresh();
    });
    // A router revisit can restore a snapshot from before a local mutation.
    const seedRefresh = changed ? window.setTimeout(refresh, 0) : undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 30_000);
    return () => {
      readSequence.current++;
      stop();
      window.clearInterval(timer);
      window.clearTimeout(seedRefresh);
    };
  }, [refresh]);

  async function edit(input: CartInput) {
    if (busy.current) return;
    busy.current = true;
    setWorking(true);
    setProblem("");
    try {
      accept(await mutateCart(input));
    } catch (error) {
      setProblem(
        error instanceof Error
          ? error.message
          : "The cart could not be updated.",
      );
      await refresh();
    } finally {
      busy.current = false;
      setWorking(false);
    }
  }

  return { cart, working, problem, accept, edit, refresh };
}
