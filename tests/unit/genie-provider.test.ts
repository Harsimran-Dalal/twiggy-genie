import { APICallError } from "ai";
import { expect, test, vi } from "vitest";
import { affirmative, constraintsFor } from "@/lib/ai/intent";
import { askProviders, type Provider } from "@/lib/ai/provider";
import type { Attempt } from "@/types/genie";

vi.mock("server-only", () => ({}));

function quota(statusCode = 429) {
  return new APICallError({
    message: "private error body",
    statusCode,
    url: "https://provider.test",
    requestBodyValues: {},
  });
}
function setup() {
  const context = {
    descriptions: { search_restaurants: "", get_menu: "", view_cart: "" },
    instructions: "",
    messages: [],
    signal: new AbortController().signal,
    text: vi.fn(() => true),
    execute: vi.fn(async () => ({})),
  };
  const attempts: Attempt[] = [];
  return { context, attempts };
}

test("a pre-output Gemini quota error switches once and records safe usage", async () => {
  const { context, attempts } = setup();
  const provider = vi.fn<Provider>(async (name, callbacks) => {
    callbacks.request();
    if (name === "gemini") throw quota();
    callbacks.actualModel("example/free-model");
    callbacks.text("Available options");
    callbacks.usage({ input: 29, output: 5, cached: 0 });
  });
  await askProviders(provider, context, attempts);
  expect(provider.mock.calls.map(([name]) => name)).toEqual([
    "gemini",
    "openrouter",
  ]);
  expect(context.text).toHaveBeenCalledExactlyOnceWith("Available options");
  expect(attempts[1]).toMatchObject({
    actualModel: "example/free-model",
    requests: 1,
    usage: { input: 29, output: 5, cached: 0 },
  });
  expect(JSON.stringify(attempts)).not.toContain("private error body");
});

test.each(["text", "tool", "configuration"] as const)(
  "fallback is blocked after %s",
  async (mode) => {
    const { context, attempts } = setup();
    const provider = vi.fn<Provider>(async (_name, callbacks) => {
      if (mode === "text") callbacks.text("Visible");
      if (mode === "tool") await callbacks.execute("view_cart", {});
      throw quota(mode === "configuration" ? 403 : 429);
    });
    await expect(
      askProviders(provider, context, attempts),
    ).rejects.toMatchObject({
      statusCode: mode === "configuration" ? 403 : 429,
    });
    expect(provider).toHaveBeenCalledTimes(1);
    expect(context.execute).toHaveBeenCalledTimes(mode === "tool" ? 1 : 0);
  },
);

test("an abortable provider deadline fails over before output", async () => {
  const { context, attempts } = setup();
  const provider: Provider = async (name, callbacks) => {
    if (name === "gemini")
      await new Promise((_, reject) => {
        callbacks.signal.addEventListener(
          "abort",
          () => reject(callbacks.signal.reason),
          { once: true },
        );
      });
    else callbacks.text("Recovered");
  };
  await askProviders(provider, context, attempts, 25);
  expect(attempts.map(({ outcome }) => outcome)).toEqual([
    "failed",
    "completed",
  ]);
});

test("extracts hard restrictions and preserves them across follow-up edits", () => {
  const { next } = constraintsFor(
    "Find something spicy under 300, vegetarian, no peanuts and delivered within 30 minutes.",
    {},
  );
  expect(next).toEqual({
    diet: "veg",
    excluded_allergens: ["peanut"],
    budget: { amount: 300, comparison: "under" },
    max_delivery_eta: 30,
    min_spice_level: 4,
  });
  expect(constraintsFor("Actually make it Jain.", next).next).toEqual({
    ...next,
    diet: "jain",
  });
  expect(
    constraintsFor("Swap the paneer for something less spicy.", next).next
      .min_spice_level,
  ).toBeUndefined();
  expect(constraintsFor("At most ₹300", {}).next.budget).toEqual({
    amount: 300,
    comparison: "at_most",
  });
  expect(constraintsFor("Under ₹ 300.", {}).next.budget).toEqual({
    amount: 300,
    comparison: "under",
  });
  expect(constraintsFor("No sesame", {}).clarification).toMatch(
    /^Which allergen/,
  );
  expect(affirmative("Yes, place the order.")).toBe(true);
  expect(affirmative("Yes, but make it two.")).toBe(false);
  expect(affirmative("Yes, confirm the higher total.")).toBe(true);
});

test("an allergen list can end at a separate first-person diet clause", () => {
  const result = constraintsFor(
    "Suggest something spicy under 280 that arrives in 25 minutes, no peanut and soy, I am vegetarian",
    {},
  );
  expect(result.clarification).toBeUndefined();
  expect(result.next).toMatchObject({
    diet: "veg",
    excluded_allergens: ["peanut", "soy"],
    budget: { amount: 280, comparison: "under" },
    max_delivery_eta: 25,
    min_spice_level: 4,
  });
  expect(
    constraintsFor("No peanut and sesame, I am vegetarian", {}).clarification,
  ).toBeDefined();
});
