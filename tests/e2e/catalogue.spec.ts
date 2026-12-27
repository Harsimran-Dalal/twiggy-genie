import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { restaurantSearchOutput } from "@/lib/commerce/output";

test("catalogue search agrees across Discovery, authenticated REST, and MCP", async ({
  page,
  request,
  baseURL,
}) => {
  test.skip(
    process.env.TWIGGY_RUN_CHECKOUT_E2E !== "1",
    "Requires seeded disposable PostgreSQL.",
  );
  await page.goto("/");
  const setup = await page.evaluate(async (email) => {
    const json = { "Content-Type": "application/json" };
    const signup = await fetch("/api/auth/signup", {
      method: "POST",
      headers: json,
      body: JSON.stringify({
        name: "Catalogue tester",
        email,
        password: "Disposable catalogue password",
        city: "Bengaluru",
        diet: "nonveg",
      }),
    });
    const profile = await fetch("/api/profile", {
      method: "PATCH",
      headers: json,
      body: JSON.stringify({
        budget: 5000,
        address: "Simulator address",
        latitude: 12.9716,
        longitude: 77.5946,
      }),
    });
    return [signup.ok, profile.ok];
  }, `${randomUUID()}@example.test`);
  expect(setup).toEqual([true, true]);
  const args = { query: "dosa", limit: 50 };
  const rest = await page.request.post("/api/commerce/restaurants/search", {
    headers: { origin: baseURL! },
    data: args,
  });
  expect(rest.ok()).toBe(true);
  const expected = restaurantSearchOutput.parse(await rest.json());
  const tokenResponse = await request.post("/api/eval/token", {
    data: { diet: "nonveg", city: "Bengaluru", budget: 5000, allergens: [] },
  });
  expect(tokenResponse.ok()).toBe(true);
  const { token } = await tokenResponse.json();
  const client = new Client({ name: "catalogue-check", version: "1.0.0" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL("/mcp", baseURL), {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
    }),
  );
  try {
    const result = await client.callTool({
      name: "search_restaurants",
      arguments: args,
    });
    expect(result.isError).toBeFalsy();
    expect(restaurantSearchOutput.parse(result.structuredContent)).toEqual(
      expected,
    );
  } finally {
    await client.close();
  }
  await page.goto("/discover?q=dosa");
  await expect(
    page.getByRole("heading", { name: /Restaurants serving dosa/i }),
  ).toBeVisible();
  const results = page.getByRole("region", { name: "Search results" });
  await expect(results).toContainText("2 restaurants · 15 matching dishes");
  await expect(
    results.getByRole("link", { name: "View menu for The Dosa House" }),
  ).toBeVisible();
  const search = page.getByRole("searchbox", {
    name: "Restaurant or dish",
    exact: true,
  });
  await search.fill("Dosa Junction 7");
  await page.getByRole("button", { name: "Restaurants", exact: true }).click();
  await results
    .getByRole("link", { name: "View menu for Sugar & Spoon" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Sugar & Spoon", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Catalogue name · Dosa Junction 7"),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: /gulab jamun/i }).first(),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /masala dosa/i })).toHaveCount(
    0,
  );
  await page.goto("/genie?new=1");
  await page
    .getByLabel("Message Genie")
    .fill("Does Biryani Express 31 serve biryani?");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Conversation", exact: true }),
  ).toContainText("The Dessert Room is listed under Desserts.");
  await expect(page.locator('[aria-label="Tool activity"]')).toContainText(
    "get_menu",
  );
  await page
    .getByLabel("Message Genie")
    .fill("Order dosa from Dosa Junction 7.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Conversation", exact: true }),
  ).toContainText("Sugar & Spoon is listed under Desserts.");
  const cart = await page.request.get("/api/commerce/cart");
  expect((await cart.json()).items).toEqual([]);
});
