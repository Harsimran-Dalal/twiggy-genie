import { expect, test } from "@playwright/test";

test("serves the home page and links to JSON liveness", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Twiggy Genie" }),
  ).toBeVisible();

  const statusResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/healthz",
  );
  await page.getByRole("link", { name: "Check service status" }).click();
  const response = await statusResponse;
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("no-store");
  expect(await response.json()).toEqual({ status: "ok" });
});

test("an anonymous visitor is sent to sign in from the protected profile", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "My profile" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(
    page.getByRole("heading", { name: "Create an account" }),
  ).toBeVisible();
  await expect(page.getByLabel("City")).toBeVisible();
});

test("the production cart route denies anonymous access", async ({
  request,
}) => {
  const response = await request.get("/api/commerce/cart");
  expect(response.status()).toBe(401);
  expect(response.headers()["cache-control"]).toBe("no-store");
  expect(await response.json()).toMatchObject({
    error: { code: "UNAUTHENTICATED" },
  });
});
