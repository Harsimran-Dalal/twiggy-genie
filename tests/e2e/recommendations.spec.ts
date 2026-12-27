import { expect, test, type Response } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { GenieEvent, RecommendationResult } from "@/types/genie";

async function events(response: Response) {
  expect(response.ok()).toBe(true);
  return (await response.text())
    .split("\n")
    .flatMap((line) =>
      line.startsWith("data: ")
        ? [JSON.parse(line.slice(6)) as GenieEvent]
        : [],
    );
}
const calls = (items: GenieEvent[]) =>
  items.flatMap((e) => (e.type === "tool_start" ? [e.name] : []));
const cards = (items: GenieEvent[]) =>
  items.flatMap((e) => (e.type === "recommendations" ? e.dishes : []));
const text = (items: GenieEvent[]) =>
  items.flatMap((e) => (e.type === "text_delta" ? [e.delta] : [])).join("");

test("a signed-in diner can compare, inspect and add the exact recommended dish through MCP", async ({
  page,
}) => {
  test.skip(
    process.env.TWIGGY_RUN_CHECKOUT_E2E !== "1",
    "Requires a seeded disposable PostgreSQL database.",
  );
  await page.goto("/");
  const setup = await page.evaluate(async (email) => {
    const signup = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Recommendation Tester",
        email,
        password: "Disposable fixture password",
        city: "Bengaluru",
        diet: "veg",
      }),
    });
    const profile = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        budget: 1000,
        address: "Disposable simulator address",
        latitude: 12.97,
        longitude: 77.59,
      }),
    });
    return [signup.status, profile.status];
  }, `${randomUUID()}@example.test`);
  expect(setup.every((status) => status >= 200 && status < 300)).toBe(true);
  await page.goto("/genie?new=1");
  const request = async (act: () => Promise<void>) => {
    const pending = page.waitForResponse(
      (r) =>
        new URL(r.url()).pathname === "/api/chat" &&
        r.request().method() === "POST",
    );
    await act();
    const response = await pending;
    const stream = await events(response);
    expect(stream.at(-1)?.type).toBe("done");
    expect(text(stream)).not.toMatch(/\b[DR]\d{3,4}\b/);
    return { stream, input: response.request().postDataJSON() };
  };
  const send = (message: string) =>
    request(async () => {
      await page.getByLabel("Message Genie").fill(message);
      await page
        .getByRole("button", { name: "Send message", exact: true })
        .click();
    });
  const readCart = async () => {
    const res = await page.request.get("/api/commerce/cart");
    expect(res.ok()).toBe(true);
    return res.json();
  };
  const dietary = await send(
    "Find something spicy under ₹300, vegetarian, no peanuts, and delivered within 30 minutes.",
  );
  expect(calls(dietary.stream)).toEqual(["search_restaurants"]);
  expect(text(dietary.stream)).toBe(
    "I found a few options that match your preferences.",
  );
  expect(cards(dietary.stream).length).toBeGreaterThan(0);
  for (const item of cards(dietary.stream)) {
    expect(item).toMatchObject({
      image: expect.stringMatching(/^\/images\//),
      rating: expect.any(Number),
      veg_type: "veg",
    });
    expect(item.price).toBeLessThan(300);
    expect(item.eta).not.toBeNull();
    expect(item.eta!).toBeLessThanOrEqual(30);
    expect(item.spice_level).toBeGreaterThanOrEqual(4);
    expect(item.allergens).not.toContain("peanut");
  }
  expect((await readCart()).items).toEqual([]);
  await page.getByRole("button", { name: "New conversation" }).click();
  const unavailable = await send("Find chai");
  expect(calls(unavailable.stream)).toEqual(["search_restaurants"]);
  expect(cards(unavailable.stream)).toEqual([]);
  expect(text(unavailable.stream)).toContain("another drink or snack");
  expect((await readCart()).items).toEqual([]);
  const menu = await send("Show menu for R001");
  expect(calls(menu.stream)).toEqual(["get_menu"]);
  expect((await readCart()).items).toEqual([]);
  const original = cards(menu.stream);
  const details = original.find((d) => d.dish_id === "D0001")!;
  const duplicate = original.find(
    (d) => d.dish_name === "Rava Upma" && d.price === 286,
  )!;
  expect(original.filter((d) => d.dish_name === "Rava Upma")).toHaveLength(2);
  const locate = (dish: RecommendationResult) =>
    page.locator(`article[data-dish="${dish.dish_id}"]`).first();
  await locate(details)
    .getByRole("button", { name: "View details", exact: true })
    .click();
  const modal = page.getByRole("dialog", { name: details.dish_name });
  await expect(modal).toContainText(details.restaurant_name);
  await expect(modal).toContainText("10 min preparation");
  await modal.getByRole("button", { name: "Close details" }).click();
  expect((await readCart()).items).toEqual([]);
  const add = await request(() =>
    locate(duplicate)
      .getByRole("button", { name: "Add Rava Upma", exact: true })
      .click(),
  );
  expect(add.input.action).toEqual({
    kind: "add",
    dish_id: duplicate.dish_id,
    quantity: 1,
  });
  expect(calls(add.stream)).toEqual(["add_to_cart"]);
  const expectedCart = await readCart();
  expect(expectedCart.items).toMatchObject([
    { dish_id: duplicate.dish_id, quantity: 1, unit_price_inr: 286 },
  ]);
  for (const [kind, label] of [
    ["ask", "Ask Genie"],
    ["similar", "Show similar"],
    ["cheaper", "Find cheaper"],
    ["milder", "Less spicy"],
  ] as const) {
    const action = await request(() =>
      locate(details).getByRole("button", { name: label, exact: true }).click(),
    );
    expect(action.input.action).toEqual({ kind, dish_id: details.dish_id });
    expect(calls(action.stream)).toEqual(
      kind === "ask"
        ? ["search_restaurants"]
        : ["search_restaurants", "search_restaurants"],
    );
    if (kind === "ask")
      expect(text(action.stream)).toContain(details.restaurant_name);
    else {
      const matches = cards(action.stream);
      expect(matches.length).toBeGreaterThan(0);
      for (const match of matches) {
        expect(match.dish_id).not.toBe(details.dish_id);
        if (kind === "cheaper") expect(match.price).toBeLessThan(details.price);
        if (kind === "milder")
          expect(match.spice_level).toBeLessThan(details.spice_level);
      }
    }
    expect(await readCart()).toEqual(expectedCart);
  }
  await expect(
    page.getByRole("region", { name: "Conversation", exact: true }),
  ).not.toContainText(/\b[DR]\d{3,4}\b/);
});
