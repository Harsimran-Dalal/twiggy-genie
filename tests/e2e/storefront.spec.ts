import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function audit(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(
    results.violations.map(({ id, nodes }) => ({
      id,
      elements: nodes.map(({ target }) => target),
    })),
  ).toEqual([]);
}
async function noHorizontalOverflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(1);
}

test("landing and signup pass keyboard and axe checks at desktop and mobile widths", async ({
  page,
}) => {
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: "Chat with Genie" }),
    ).toBeVisible();
    await expect(
      page.getByRole("img", { name: /tandoori paneer/i }),
    ).toBeVisible();
    await noHorizontalOverflow(page);
    await audit(page);
  }
  await page.getByRole("link", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(
    page.getByRole("heading", { name: "Create an account" }),
  ).toBeVisible();
  await audit(page);
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe(
    "BODY",
  );
});

test("mobile onboarding, menu, cart drawer, checkout and order history use real commerce", async ({
  page,
}) => {
  test.skip(
    process.env.TWIGGY_RUN_CHECKOUT_E2E !== "1",
    "Requires a seeded disposable PostgreSQL database.",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.name));

  await page.goto("/signup");
  await page.getByLabel("Name", { exact: true }).fill("Storefront tester");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`storefront-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("Disposable storefront password");
  await page.getByLabel("City").selectOption("Bengaluru");
  await page.getByLabel("Diet").selectOption("veg");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page
    .getByLabel("Delivery address")
    .fill("Simulator delivery point, Bengaluru");
  await page.getByRole("button", { name: "Use city center" }).click();
  await expect(page.getByLabel("Latitude")).toHaveValue("12.9716");
  await page.getByRole("button", { name: "Save and open Genie" }).click();
  await expect(page).toHaveURL(/\/genie$/);
  await expect(
    page.getByRole("heading", { name: "Chat with Genie", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveTitle("Twiggy Genie");
  await noHorizontalOverflow(page);
  await audit(page);

  await page.getByRole("link", { name: "Preferences", exact: true }).click();
  await page.getByLabel("Default budget (INR)").fill("1000");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toHaveText("Profile saved.");
  await page
    .getByRole("link", { name: "Discover restaurants", exact: true })
    .click();
  await page
    .getByRole("searchbox", { name: "Restaurant or dish", exact: true })
    .fill("Chaat Hub 1");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page
    .getByRole("link", { name: "View menu for The Dosa House", exact: true })
    .click();
  await expect(page).toHaveURL(/\/restaurants\/R001$/);
  await page
    .getByRole("button", { name: "Add Mysore Masala Dosa", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "added to your cart" }),
  ).toBeAttached();

  await page
    .getByRole("link", { name: "Chat with Genie", exact: true })
    .click();
  const drawerButton = page.getByRole("button", { name: "Open cart drawer" });
  await drawerButton.click();
  const drawer = page.getByRole("dialog", { name: "Cart drawer" });
  await expect(drawer.getByRole("region", { name: "Cart" })).toContainText(
    "₹343.00",
  );
  await audit(page);
  await drawer
    .getByRole("button", { name: "Increase quantity of Mysore Masala Dosa" })
    .click();
  await expect(drawer.getByRole("region", { name: "Cart" })).toContainText(
    "₹686.00",
  );
  await drawer.getByRole("button", { name: "Review in chat" }).click();
  await expect(drawer).toBeHidden();
  await expect(
    page.getByRole("region", { name: "Order preview" }),
  ).toContainText("₹686.00");
  await page.getByRole("button", { name: "Approve order" }).click();
  await expect(
    page.getByRole("region", { name: "Current order" }),
  ).toContainText("PLACED");
  await page.getByRole("link", { name: "Track order", exact: true }).click();
  await expect(
    page.getByRole("list", { name: "Order progress" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Back to orders" }).click();
  await expect(page.getByRole("heading", { name: "My orders" })).toBeVisible();
  await expect(
    page.getByText("2 × Mysore Masala Dosa", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Chat with Genie", exact: true })
    .click();
  await page.getByRole("button", { name: "New conversation" }).click();
  await page.getByRole("button", { name: "Order my usual" }).click();
  await expect(
    page.getByRole("region", { name: "Conversation", exact: true }),
  ).toContainText("after your first delivered order");
  await expect(page.getByRole("region", { name: "Current order" })).toHaveCount(
    0,
  );
  expect(errors).toEqual([]);
});
