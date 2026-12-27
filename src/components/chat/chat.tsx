"use client";

import {
  Check,
  CircleAlert,
  Square,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Plus,
  Send,
  ShoppingBag,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CartPanel } from "@/components/cart/cart-panel";
import { GenieMascot, GenieAvatar } from "@/components/genie/mascot";
import { FoodCard, Rail, fly } from "@/components/food/cards";
import { LiveChatOrder } from "./live-order";
import { FoodImage } from "@/components/food/FoodImage";
import { StorefrontShell } from "@/components/storefront/shell";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/use-cart";
import { dietLabels, inr } from "@/lib/commerce/presentation";
import type { CartInput } from "@/lib/validators/commerce";
import type {
  Cart,
  GenieEvent,
  HistoryEntry,
  Order,
  RecentConversation,
  Recommendation,
} from "@/types/genie";
import type { RecommendationAction } from "@/lib/ai/intent";
import { VoiceButton } from "./voice";

type Preview = Extract<GenieEvent, { type: "preview" }>;
type Repeat = Extract<GenieEvent, { type: "repeat_order" }>["order"];
type Trace = Extract<GenieEvent, { type: "tool_start" | "tool_result" }>;

function friendly(value: string) {
  return value
    .replace(/\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b/gi, "from Genie")
    .replace(/\s*\([DR]\d{3,4}\)/gi, "")
    .replace(/\bD\d{4}\b/gi, "selected dish")
    .replace(/\bR\d{3}\b/gi, "selected restaurant");
}
const toolLabels: Record<string, string> = {
  search_restaurants: "Searching nearby restaurants",
  get_menu: "Checking menu and dietary preferences",
  add_to_cart: "Updating your cart",
  view_cart: "Checking your cart",
  preview_order: "Checking allergens and calculating delivery time",
  place_order: "Placing your approved order",
  track_order: "Checking order progress",
  cancel_order: "Cancelling your order",
};
const resultLabels: Record<string, string> = {
  search_restaurants: "Matching restaurants checked",
  get_menu: "Eligible dishes checked",
  add_to_cart: "Cart updated",
  view_cart: "Cart checked",
  preview_order: "Order preview ready",
  place_order: "Order approval processed",
  track_order: "Order status checked",
  cancel_order: "Cancellation processed",
};

async function readEvents(
  body: ReadableStream<Uint8Array>,
  receive: (event: GenieEvent) => void,
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      let boundary;
      while ((boundary = buffer.indexOf("\n\n")) !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const data = frame
          .split("\n")
          .find((line) => line.startsWith("data: "));
        if (data) receive(JSON.parse(data.slice(6)) as GenieEvent);
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export function Chat({
  conversationId,
  firstName,
  quick,
  initialCards,
  picks,
  history,
  mealTitle,
  initialOrder,
  recent,
  initialCart,
  city,
  diet,
  locationReady,
}: {
  firstName: string;
  quick: (string | null)[];
  initialCards: Record<number, Recommendation[]>;
  picks: Recommendation[];
  conversationId?: string;
  history: HistoryEntry[];
  mealTitle: string;
  initialOrder?: Order;
  recent: RecentConversation[];
  initialCart: Cart;
  city: string;
  diet: keyof typeof dietLabels;
  locationReady: boolean;
}) {
  const conversation = useRef(conversationId);
  const [selected, setSelected] = useState(conversationId);
  const [threads, setThreads] = useState(recent);
  const [messages, setMessages] = useState(history);
  const [answer, setAnswer] = useState("");
  const [draft, setDraft] = useState("");
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState("");
  const [trace, setTrace] = useState<Trace[]>([]);
  const [preview, setPreview] = useState<Preview>();
  const [order, setOrder] = useState<Order | undefined>(initialOrder);
  const [repeat, setRepeat] = useState<Repeat>();
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const busy = useRef(false);
  const router = useRouter();
  const clearDialog = useRef<HTMLDialogElement>(null);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState("");
  const historyDrawer = useRef<HTMLDialogElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const controller = useRef<AbortController | null>(null);
  const voiceDraft = useRef(false);
  const [listening, setListening] = useState(false);
  const [past, setPast] = useState(initialCards);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const wish = sessionStorage.getItem("genie-wish");
      if (wish) {
        setDraft(wish);
        sessionStorage.removeItem("genie-wish");
        composer.current?.focus();
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      controller.current?.abort();
    };
  }, []);
  const prompts = [
    ["Something spicy", "Find spicy food under ₹300", quick[0]],
    ["Quick delivery", "Show meals arriving within 30 minutes", quick[1]],
    ["Budget bites", "Find something delicious under ₹200", quick[2]],
    ["Sweet cravings", "Show me desserts that fit my preferences", quick[3]],
    ["Surprise me", "Recommend something based on my preferences", quick[4]],
    ["Comfort food", "Find a comforting Indian meal", quick[5]],
  ] as const;
  const latest = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { cart, accept, refresh } = useCart(initialCart);

  useEffect(() => {
    if (working) latest.current?.scrollIntoView({ block: "nearest" });
  }, [
    working,
    messages.length,
    trace.length,
    preview,
    recommendations.length,
    answer.length,
  ]);

  function newChat() {
    if (busy.current) return;
    conversation.current = undefined;
    setSelected(undefined);
    setMessages([]);
    setPast({});
    setTrace([]);
    setPreview(undefined);
    setOrder(undefined);
    setRepeat(undefined);
    setRecommendations([]);
    setProblem("");
    voiceDraft.current = false;
    setDraft("");
    window.history.replaceState(null, "", "/genie?new=1");
    composer.current?.focus();
  }

  async function clearHistory() {
    if (busy.current) return;
    busy.current = true;
    setClearing(true);
    setClearError("");
    try {
      const response = await fetch("/api/chat", { method: "DELETE" });
      if (!response.ok) {
        const failure = (await response.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        setClearError(
          failure?.error?.message ??
            "Couldn't clear history. Please try again.",
        );
        return;
      }
      busy.current = false;
      clearDialog.current?.close();
      historyDrawer.current?.close();
      setThreads([]);
      newChat();
      router.refresh();
    } catch {
      setClearError("Couldn't reach Genie. Please try again.");
    } finally {
      busy.current = false;
      setClearing(false);
    }
  }

  async function submit(
    message: string,
    approval?: string,
    action?: RecommendationAction,
    source?: "voice" | "keyboard" | "button",
  ) {
    if (!message.trim() || busy.current) return;
    busy.current = true;
    controller.current = new AbortController();
    if (recommendations.length)
      setPast((prev) => ({ ...prev, [messages.length - 1]: recommendations }));
    conversation.current ??= crypto.randomUUID();
    const id = conversation.current;
    setSelected(id);
    setMessages((entries) => [...entries, { role: "user", content: message }]);
    voiceDraft.current = false;
    setDraft("");
    setAnswer("");
    setProblem("");
    setTrace([]);
    setPreview(undefined);
    setRepeat(undefined);
    setRecommendations([]);
    setWorking(true);

    let assistant = "",
      answerFrame = 0;
    let cartWasUncertain = false;
    let finished = false;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        signal: controller.current.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          conversation_id: id,
          turn_id: crypto.randomUUID(),
          approval_id: source === "voice" ? undefined : approval,
          source,
          action,
        }),
      });
      if (!response.ok || !response.body) {
        const failure = await response.json().catch(() => ({}));
        setProblem(
          failure.error?.message ?? "The chat request could not be completed.",
        );
        return;
      }
      await readEvents(response.body, (event) => {
        switch (event.type) {
          case "text_delta":
            assistant += event.delta;
            if (!answerFrame)
              answerFrame = requestAnimationFrame(() => {
                answerFrame = 0;
                setAnswer(assistant);
              });
            break;
          case "tool_start":
            if (event.name === "add_to_cart" || event.name === "place_order")
              cartWasUncertain = true;
            setTrace((tools) => [...tools, event]);
            break;
          case "tool_result":
            setTrace((tools) =>
              tools.map((tool) =>
                tool.actionId === event.actionId ? event : tool,
              ),
            );
            break;
          case "cart_update":
            accept(event.cart);
            cartWasUncertain = false;
            const added =
              action?.kind === "add"
                ? action.dish_id
                : /^Add (?:\d+ )?(D\d{4})$/i.exec(message)?.[1]?.toUpperCase();
            if (added && event.cart.items.some((i) => i.dish_id === added))
              fly(
                Array.from(
                  document.querySelectorAll<HTMLElement>(
                    `[data-dish="${added}"]`,
                  ),
                ).at(-1) ?? null,
              );
            break;
          case "recommendations":
            setRecommendations((items) => [
              ...items,
              ...event.dishes.map(({ dish_name, price, eta, ...rest }) => ({
                ...rest,
                name: dish_name,
                price_inr: price,
                eta_minutes: eta,
              })),
            ]);
            break;
          case "repeat_order":
            setRepeat(event.order);
            break;
          case "preview":
            setPreview(event);
            break;
          case "order_status":
            setOrder(event.order);
            break;
          case "error":
            setProblem(event.message);
            break;
          case "done":
            finished = true;
            break;
        }
      });
      if (finished) {
        window.history.replaceState(null, "", `/genie?c=${id}`);
        setThreads((entries) =>
          [
            {
              id,
              title:
                entries.find((entry) => entry.id === id)?.title ??
                message.slice(0, 70),
            },
            ...entries.filter((entry) => entry.id !== id),
          ].slice(0, 8),
        );
      } else
        setProblem(
          "The connection ended early. Check your cart or order before retrying.",
        );
    } catch {
      if (controller.current.signal.aborted) {
        setTrace([]);
        setProblem(
          "Reply stopped. Check the cart or orders before trying again.",
        );
        return;
      }
      setProblem(
        "The connection ended early. Check your cart or order before retrying.",
      );
    } finally {
      cancelAnimationFrame(answerFrame);
      if (assistant)
        setMessages((entries) => [
          ...entries,
          { role: "assistant", content: assistant },
        ]);
      setAnswer("");
      setWorking(false);
      busy.current = false;
      if (!finished || cartWasUncertain) void refresh();
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit(
      draft.trim(),
      preview?.approval_id,
      undefined,
      voiceDraft.current ? "voice" : "keyboard",
    );
  }

  async function edit(input: CartInput) {
    if (input.operation === "set")
      await submit(`Set ${input.dish_id} quantity to ${input.quantity}`);
    if (input.operation === "remove") await submit(`Remove ${input.dish_id}`);
  }

  function checkout() {
    dialog.current?.close();
    void submit("Checkout");
  }

  const label = (message: string) => {
    let text = message;
    for (const dish of [
      ...picks,
      ...Object.values(past).flat(),
      ...recommendations,
    ]) {
      text = text
        .replaceAll(dish.dish_id, () => dish.name)
        .replaceAll(dish.restaurant_id, () => dish.restaurant_name);
    }
    for (const item of cart.items)
      text = text.replaceAll(item.dish_id, () => item.name);
    return friendly(text);
  };
  const confirmed =
    order?.status === "PLACED" &&
    trace.some(
      (tool) =>
        tool.name === "place_order" && tool.type === "tool_result" && tool.ok,
    );
  const mood = problem
    ? "error"
    : confirmed
      ? "celebrating"
      : recommendations.length
        ? "happy"
        : working
          ? trace.some(
              (tool) =>
                tool.name === "search_restaurants" || tool.name === "get_menu",
            )
            ? "searching"
            : "thinking"
          : "idle";
  const recentLinks = threads.length ? (
    <ul className="grid gap-0.5">
      {threads.map((thread) => (
        <li key={thread.id} className="min-w-0">
          <Link
            href={`/genie?c=${thread.id}`}
            onClick={() => historyDrawer.current?.close()}
            aria-current={selected === thread.id ? "page" : undefined}
            className={`block truncate rounded-xl px-3 py-2 text-sm hover:bg-muted ${selected === thread.id ? "bg-muted font-semibold" : "text-muted-foreground"}`}
          >
            {label(thread.title)}
          </Link>
        </li>
      ))}
    </ul>
  ) : (
    <p className="px-2 py-1 text-xs text-muted-foreground">
      Conversations will appear here.
    </p>
  );
  const clearButton = threads.length > 0 && (
    <button
      type="button"
      className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-destructive hover:bg-muted disabled:opacity-50"
      disabled={working || clearing}
      onClick={() => {
        setClearError("");
        clearDialog.current?.showModal();
      }}
    >
      <Trash2 size={15} aria-hidden />
      Clear conversation history
    </button>
  );
  const sidebar = (
    <div className="flex min-w-0 items-start gap-2 px-4 pb-3 lg:block lg:border-t lg:border-border lg:pt-5">
      <Button
        type="button"
        onClick={newChat}
        disabled={working}
        className="min-w-0 flex-1 rounded-xl lg:w-full lg:justify-start"
      >
        <Plus size={19} aria-hidden />
        New conversation
      </Button>
      <div className="shrink-0 lg:hidden">
        <button
          className="flex min-h-11 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold"
          onClick={() => historyDrawer.current?.showModal()}
        >
          <MessageCircle size={15} aria-hidden />
          Recent
        </button>
        <dialog
          ref={historyDrawer}
          className="history"
          aria-label="Recent conversations"
        >
          <div className="mb-4 flex items-center justify-between">
            <strong>Recent conversations</strong>
            <button
              className="round"
              aria-label="Close history"
              onClick={() => historyDrawer.current?.close()}
            >
              <X size={19} />
            </button>
          </div>
          {recentLinks}
          {clearButton}
        </dialog>
      </div>
      <section
        className="mt-5 hidden lg:block"
        aria-label="Recent conversations"
      >
        <h2 className="mb-1 flex min-h-8 items-center gap-2 px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          <MessageCircle size={14} aria-hidden />
          Recent conversations
        </h2>
        {recentLinks}
        {clearButton}
      </section>
    </div>
  );

  const cartLink = (
    <button
      type="button"
      onClick={() => {
        dialog.current?.showModal();
        setDrawerOpen(true);
      }}
      data-bag
      aria-label={
        "Open cart drawer, " +
        cart.items.reduce((n, item) => n + item.quantity, 0) +
        " items"
      }
      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-border px-3 text-sm font-semibold text-primary xl:hidden"
    >
      <ShoppingBag size={17} aria-hidden />
      {cart.items.reduce((sum, item) => sum + item.quantity, 0)}
    </button>
  );

  const cartPanel = (
    <CartPanel cart={cart} edit={edit} working={working} checkout={checkout} />
  );
  const displayText = (text: string) =>
    text.startsWith("Here are options that match your restrictions:")
      ? "I found a few options that match your preferences."
      : text;
  return (
    <StorefrontShell
      count={cart.items.reduce((n, i) => n + i.quantity, 0)}
      sidebar={sidebar}
      mobileAction={cartLink}
    >
      <dialog
        ref={clearDialog}
        aria-labelledby="clear-history-title"
        onCancel={(event) => {
          if (clearing) event.preventDefault();
        }}
        className="m-auto w-[min(92vw,26rem)] rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-xl backdrop:bg-black/45"
      >
        <h2 className="text-xl font-bold" id="clear-history-title">
          Clear conversation history?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          This permanently deletes all your saved Genie conversations. Your
          cart, orders and profile stay as they are.
        </p>
        {clearError && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {clearError}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button
            autoFocus
            type="button"
            variant="outline"
            disabled={clearing}
            onClick={() => clearDialog.current?.close()}
          >
            Keep conversations
          </Button>
          <Button
            type="button"
            disabled={clearing}
            onClick={() => void clearHistory()}
          >
            {clearing ? "Clearing history?" : "Clear history"}
          </Button>
        </div>
      </dialog>
      <div className="grid min-h-[calc(100dvh-11rem)] lg:min-h-dvh xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="chat-core flex min-w-0 flex-col">
          <header className="border-b border-border/80 bg-card/65 px-4 py-4 sm:px-7">
            <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
              <h1 className="text-lg font-bold tracking-[-0.05em]">
                Chat with Genie
              </h1>
              <Link
                href={locationReady ? "/profile" : "/onboarding"}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-semibold hover:border-primary"
              >
                <MapPin size={15} className="text-primary" aria-hidden />
                {locationReady ? city : "Set delivery location"}
              </Link>
            </div>
          </header>

          <div className="mx-auto w-full max-w-3xl flex-1 px-4 pt-3 pb-4 sm:px-7">
            {messages.length === 0 ? (
              <motion.section
                className="welcome"
                initial={reduce ? false : { y: 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <GenieMascot
                  firstName={firstName}
                  state={listening || draft ? "listening" : "idle"}
                />
                <h2>
                  Hey{firstName ? " " + firstName : ""}!{" "}
                  <em>What are you craving?</em>
                </h2>
                <p className="bubble">
                  Tell me your mood, budget or favourite dish. I’ll check your{" "}
                  {dietLabels[diet].toLowerCase()} preferences.
                </p>
                <div className="quick">
                  {prompts.map(
                    ([title, message, dish]) =>
                      dish && (
                        <motion.button
                          key={title}
                          whileTap={reduce ? {} : { scale: 0.96 }}
                          onClick={() => void submit(message)}
                        >
                          <span className="relative size-12 shrink-0 overflow-hidden rounded-xl">
                            <FoodImage name={dish} sizes="48px" />
                          </span>
                          {title}
                        </motion.button>
                      ),
                  )}
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-x-5">
                  <button
                    className="ask"
                    onClick={() => void submit("Order my usual")}
                  >
                    Order my usual
                  </button>
                  <button
                    className="ask"
                    onClick={() => void submit("Find me a Jain lunch")}
                  >
                    Find me a Jain lunch
                  </button>
                  <button
                    className="ask"
                    onClick={() => void submit("Aaj kuch chatpata khana hai")}
                  >
                    Aaj kuch chatpata khana hai
                  </button>
                </div>
                {picks.length > 0 && (
                  <Rail title={mealTitle}>
                    {picks.map((d) => (
                      <FoodCard
                        key={d.dish_id}
                        dish={d}
                        onAction={(message, action) =>
                          void submit(message, undefined, action)
                        }
                      />
                    ))}
                  </Rail>
                )}
              </motion.section>
            ) : null}

            <div className="space-y-4" role="region" aria-label="Conversation">
              {messages.map((message, index) => (
                <div key={index} className="message">
                  <div className="flex items-start gap-2">
                    {message.role === "assistant" && (
                      <GenieAvatar
                        state={
                          message.content.endsWith("?") ? "confused" : "happy"
                        }
                      />
                    )}
                    <p
                      className={`w-fit max-w-[93%] rounded-2xl px-4 py-3 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap ${message.role === "user" ? "ml-auto rounded-br-sm bg-[#322721] text-[#fff5ea]" : "rounded-bl-sm border border-border bg-card"}`}
                    >
                      <span className="sr-only">
                        {message.role === "user" ? "You" : "Genie"}.{" "}
                      </span>
                      {message.role === "user" &&
                      /^(?:please\s+)?add\s+(?:(?:\d+|one|two|three|four|five)\s+)?D\d{4}(?:\s+to\s+(?:my\s+|the\s+)?cart)?[.!]?$/i.test(
                        message.content,
                      )
                        ? message.content
                        : label(
                            message.role === "assistant"
                              ? past[index]
                                ? displayText(message.content.split("\n")[0])
                                : displayText(message.content)
                              : message.content,
                          )}
                    </p>
                  </div>
                  {past[index] && (
                    <Rail title="Earlier picks">
                      {past[index].map((d) => (
                        <FoodCard
                          key={d.dish_id}
                          dish={d}
                          disabled={working}
                          onAction={(message, action) =>
                            void submit(message, undefined, action)
                          }
                        />
                      ))}
                    </Rail>
                  )}
                </div>
              ))}
              {answer && (
                <p className="w-fit max-w-[93%] rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                  {friendly(displayText(answer))}
                </p>
              )}
            </div>
            {working && (
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span className="genie-dots" aria-hidden>
                  &bull;&bull;&bull;
                </span>
                Genie is working…
              </div>
            )}
            {!!trace.length && (
              <details className="activity" open>
                <summary>Genie activity · {trace.length}</summary>
                <ol
                  className="mt-5 grid gap-2 rounded-2xl border border-border bg-card px-4 py-3"
                  aria-label="Tool activity"
                >
                  {trace.map((tool) => (
                    <li
                      key={tool.actionId}
                      className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground"
                    >
                      {tool.type === "tool_start" ? (
                        <LoaderCircle
                          size={15}
                          className="text-primary motion-safe:animate-spin"
                          aria-hidden
                        />
                      ) : tool.ok ? (
                        <Check
                          size={15}
                          className="text-[#176348]"
                          aria-hidden
                        />
                      ) : (
                        <CircleAlert
                          size={15}
                          className="text-destructive"
                          aria-hidden
                        />
                      )}
                      <span>
                        {tool.type === "tool_start"
                          ? (toolLabels[tool.name] ?? tool.name)
                          : tool.ok
                            ? (resultLabels[tool.name] ?? "Completed")
                            : (toolLabels[tool.name] ?? tool.name)}
                      </span>
                      <code>{tool.name}</code>
                      {tool.type === "tool_result" && (
                        <span>{tool.latencyMs} ms</span>
                      )}
                      <span className="ml-auto">
                        {tool.type === "tool_start"
                          ? "Running"
                          : tool.ok
                            ? "Done"
                            : "Needs attention"}
                      </span>
                    </li>
                  ))}
                </ol>
              </details>
            )}
            {recommendations.length > 0 && (
              <section aria-label="Food recommendations">
                <Rail title="Your matches">
                  {recommendations.map((d) => (
                    <FoodCard
                      key={d.dish_id}
                      dish={d}
                      disabled={working}
                      onAction={(message, action) =>
                        void submit(message, undefined, action)
                      }
                    />
                  ))}
                </Rail>
              </section>
            )}
            {repeat && (
              <section
                aria-label="Previous order"
                className="mt-5 rounded-2xl border border-border bg-card p-4"
              >
                <h2 className="font-serif text-2xl">
                  Order again from {repeat.restaurant_name}
                </h2>
                <ul className="mt-2 divide-y divide-border">
                  {repeat.items.map((item) => (
                    <li
                      key={item.dish_id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                    >
                      <span className="flex items-center gap-2">
                        <span className="relative size-12 shrink-0 overflow-hidden rounded-xl">
                          <FoodImage name={item.name} sizes="48px" />
                        </span>
                        {item.quantity} × {item.name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {inr.format(item.unit_price_inr)} each
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        aria-label={`Add ${item.name} again`}
                        disabled={working}
                        onClick={() =>
                          void submit(
                            `Add ${item.quantity} of ${item.name}`,
                            undefined,
                            {
                              kind: "add",
                              dish_id: item.dish_id,
                              quantity: item.quantity,
                            },
                          )
                        }
                      >
                        Add to cart
                      </Button>
                    </li>
                  ))}
                </ul>
                <Link
                  href={`/orders/${repeat.order_id}`}
                  className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-primary"
                >
                  View previous order
                </Link>
              </section>
            )}
            {preview && (
              <section
                aria-label="Order preview"
                className="mt-5 rounded-2xl border border-primary/40 bg-card p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-serif text-2xl">
                    {preview.stage === "first"
                      ? "Review your order"
                      : "Confirm the higher total"}
                  </h2>
                  <span className="font-bold">
                    {inr.format(preview.quote.total_inr)}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold">
                  {preview.quote.restaurant.display_name ??
                    preview.quote.restaurant.name}
                </p>
                <ul className="mt-2 divide-y divide-border text-sm">
                  {preview.quote.items.map((item) => (
                    <li
                      key={item.dish_id}
                      className="flex justify-between gap-2 py-2"
                    >
                      <span className="flex items-center gap-2">
                        <span className="relative size-12 shrink-0 overflow-hidden rounded-xl">
                          <FoodImage name={item.name} sizes="48px" />
                        </span>
                        {item.quantity} × {item.name}
                      </span>
                      <span className="shrink-0">
                        {inr.format(item.line_total_inr)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-sm text-muted-foreground">
                  {preview.quote.masked_address}
                  {preview.quote.eta_minutes === null
                    ? ""
                    : ` · ${preview.quote.eta_minutes} min estimated`}
                </p>
                <p className="mt-2 text-sm text-[#176348]">
                  Diet and allergen checks passed.
                </p>
                {[
                  ...new Set([
                    ...preview.quote.budget_warnings,
                    ...preview.quote.warnings,
                  ]),
                ].map((warning) => (
                  <p
                    className="mt-2 text-sm text-muted-foreground"
                    key={warning}
                  >
                    {warning}
                  </p>
                ))}
                <Button
                  type="button"
                  disabled={working}
                  onClick={() =>
                    void submit(
                      preview.stage === "first"
                        ? "Yes, place the order"
                        : "Yes, confirm the higher total",
                      preview.approval_id,
                      undefined,
                      "button",
                    )
                  }
                  className="mt-4"
                >
                  {preview.stage === "first"
                    ? "Approve order"
                    : "Approve higher total"}
                </Button>
              </section>
            )}
            {order && (
              <section
                aria-label="Current order"
                className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4"
              >
                {confirmed && <GenieAvatar size={68} state="celebrating" />}
                <LiveChatOrder key={order.order_id} initial={order} />
              </section>
            )}
            {problem && (
              <div className="mt-5 rounded-xl border border-destructive/25 bg-card p-4 text-sm">
                <p role="alert" className="text-destructive">
                  <GenieAvatar state="error" />
                  {friendly(problem)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const last = messages.findLast(
                      (entry) => entry.role === "user",
                    );
                    if (last) setDraft(last.content);
                    composer.current?.focus();
                  }}
                  className="mt-1 inline-flex min-h-10 items-center font-semibold text-primary"
                >
                  Edit last message
                </button>
              </div>
            )}
            {working && (
              <p role="status" className="sr-only">
                Genie is working
              </p>
            )}
            <div ref={latest} aria-hidden />
          </div>

          <div className="composer sticky bottom-0 z-10 border-t border-border bg-background px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-7 sm:pt-3">
            {!working && !preview && messages.length > 0 && (
              <div className="flex justify-center gap-4">
                {cart.items.length === 1 && cart.items[0].quantity !== 2 && (
                  <button
                    className="ask"
                    onClick={() => void submit("Make it two")}
                  >
                    Make it two
                  </button>
                )}

                {cart.items.length > 0 && (
                  <button
                    className="ask"
                    onClick={() => void submit("What's my total?")}
                  >
                    View total
                  </button>
                )}
              </div>
            )}
            <form
              onSubmit={handleSubmit}
              className="mx-auto flex max-w-3xl flex-wrap items-center gap-1 rounded-[1.25rem] border border-input bg-card p-1.5 shadow-[0_4px_18px_#4b32100c]"
            >
              {messages.length > 0 && (
                <GenieMascot
                  size="small"
                  interactive={false}
                  state={draft || listening ? "listening" : mood}
                />
              )}
              <label htmlFor="genie-message" className="sr-only">
                Message Genie
              </label>
              <textarea
                rows={1}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing
                  ) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                ref={composer}
                id="genie-message"
                autoComplete="off"
                className="order-0 min-w-20 flex-1 rounded-xl bg-card px-3 py-2 text-base sm:text-sm"
                placeholder="Ask Genie for anything delicious…"
                maxLength={1600}
                value={draft}
                onChange={(event) => {
                  if (!event.target.value) voiceDraft.current = false;
                  setDraft(event.target.value);
                }}
              />
              <div className="order-2">
                {working ? (
                  <Button
                    key="stop"
                    type="button"
                    aria-label="Stop generation"
                    onClick={() => controller.current?.abort()}
                  >
                    <Square size={16} />
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    aria-label="Send message"
                    disabled={working || !draft.trim()}
                    className="size-11 px-0"
                  >
                    <Send size={17} aria-hidden />
                  </Button>
                )}
              </div>
              <VoiceButton
                key={selected ? "active" : "new"}
                reply={label(
                  displayText(
                    messages.findLast((message) => message.role === "assistant")
                      ?.content ?? "",
                  ),
                )}
                onListen={setListening}
                onText={(message) => {
                  voiceDraft.current = true;
                  setDraft((previous) =>
                    `${previous} ${message}`.trim().slice(0, 1600),
                  );
                  composer.current?.focus();
                }}
                disabled={working}
              />
            </form>
          </div>
        </div>
        <aside className="hidden border-l border-border bg-[#fff6ef] px-4 pt-5 xl:block">
          <div className="sticky top-4 max-h-[96dvh] overflow-y-auto">
            {cartPanel}
          </div>
        </aside>
      </div>
      <dialog
        ref={dialog}
        onClose={() => setDrawerOpen(false)}
        aria-label="Cart drawer"
        className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[88dvh] w-full max-w-none overflow-y-auto rounded-t-[1.5rem] border border-border bg-background p-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop:bg-[#24150f]/50 xl:hidden"
      >
        <div className="mb-1 flex justify-end">
          <button
            type="button"
            aria-label="Close cart drawer"
            onClick={() => dialog.current?.close()}
            className="grid size-11 place-content-center rounded-full bg-card text-primary"
          >
            <X size={19} aria-hidden />
          </button>
        </div>
        {drawerOpen && cartPanel}
      </dialog>
    </StorefrontShell>
  );
}
