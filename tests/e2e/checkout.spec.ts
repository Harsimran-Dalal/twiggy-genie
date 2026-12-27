import { expect, test } from "@playwright/test";

test("asks for two approvals in the browser and tracks the order with live and polling updates", async ({
  page,
}) => {
  test.skip(
    process.env.TWIGGY_RUN_CHECKOUT_E2E !== "1",
    "Requires a seeded disposable PostgreSQL database.",
  );

  await page.goto("/signup");
  await page.getByLabel("Name", { exact: true }).fill("Checkout test");
  await page
    .getByLabel("Email", { exact: true })
    .fill("checkout-browser@example.test");
  await page
    .getByLabel("Password", { exact: false })
    .fill("Disposable fixture password");
  await page.getByLabel("City").selectOption("Bengaluru");
  await page.getByLabel("Diet").selectOption("veg");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);

  const setup = await page.evaluate(async () => {
    const headers = { "Content-Type": "application/json" };
    const location = await fetch("/api/profile", {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        budget: 2500,
        address: "Disposable simulator address",
        latitude: 12.97,
        longitude: 77.59,
      }),
    });
    const cart = await fetch("/api/commerce/cart", {
      method: "PATCH",
      headers,
      body: JSON.stringify({ dish_id: "D0001", quantity: 6 }),
    });
    return [location.status, cart.status];
  });
  expect(setup).toEqual([200, 200]);

  await page.goto("/checkout");
  await page.getByRole("button", { name: "Review order" }).click();
  const firstApproval = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/commerce/checkout/place" &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Confirm order details" }).click();
  const first = await firstApproval;
  expect((await first.json()).status).toBe("SECOND_CONFIRMATION_REQUIRED");
  await expect(page).toHaveURL(/\/checkout$/);

  await page
    .getByRole("button", { name: "Confirm again and place order" })
    .click();
  await expect(page).toHaveURL(/\/orders\/[a-f0-9-]+$/);
  await expect(page.getByRole("status")).toHaveText("Placed");
  await expect(page.getByText("Live updates", { exact: true })).toBeVisible();

  await page.route("**/api/orders/*/events", (route) => route.abort());
  const statusResponse = page.waitForResponse(
    (response) =>
      /^\/api\/orders\/[a-f0-9-]+$/.test(new URL(response.url()).pathname) &&
      response.request().method() === "GET",
  );
  await page.reload();
  expect((await statusResponse).ok()).toBe(true);
  await expect(page.getByText("Checking for updates")).toBeVisible();
  await page.getByRole("button", { name: "Cancel order" }).click();
  await expect(page.getByRole("status")).toHaveText("Cancelled");
});
