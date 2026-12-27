import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("orders through the Genie browser using the displayed preview and restores the conversation", async ({
  page,
}) => {
  test.skip(
    process.env.TWIGGY_RUN_CHECKOUT_E2E !== "1",
    "Requires a seeded disposable PostgreSQL database.",
  );

  await page.goto("/genie");
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/signup");
  await page.getByLabel("Name", { exact: true }).fill("Genie fixture");
  await page
    .getByLabel("Email", { exact: true })
    .fill(`genie-${randomUUID()}@example.test`);
  await page.getByLabel("Password").fill("Disposable fixture password");
  await page.getByLabel("City").selectOption("Bengaluru");
  await page.getByLabel("Diet").selectOption("veg");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  const status = await page.evaluate(
    async () =>
      (
        await fetch("/api/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            budget: 1000,
            address: "Disposable simulator address",
            latitude: 12.97,
            longitude: 77.59,
          }),
        })
      ).status,
  );
  expect(status).toBe(200);

  await page.goto("/genie");
  async function send(message: string) {
    await page.getByRole("textbox", { name: "Message Genie" }).fill(message);
    await page.getByRole("button", { name: "Send message" }).click();
  }
  await expect(page.locator(".welcome .genie-speech")).toContainText(
    "Hi Genie, I'm Genie!",
  );
  await send("Something nice");
  await expect(
    page
      .getByRole("paragraph")
      .filter({ hasText: "What kind of food are you in the mood for?" }),
  ).toBeVisible();
  const addRequest = page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === "/api/chat" &&
      request.method() === "POST",
  );
  await page.getByRole("textbox", { name: "Message Genie" }).fill("Add D0001");
  await page.getByRole("textbox", { name: "Message Genie" }).press("Enter");
  expect((await addRequest).postDataJSON().message).toBe("Add D0001");
  await expect(
    page.getByRole("region", { name: "Conversation", exact: true }),
  ).toContainText("Add D0001");
  await expect(page.getByRole("region", { name: "Cart" })).toContainText(
    "Mysore Masala Dosa",
  );
  await expect(page.getByRole("list", { name: "Tool activity" })).toContainText(
    "Cart updated",
  );
  await send("Yes, place the order.");
  await expect(
    page.getByRole("region", { name: "Order preview" }),
  ).toContainText("₹343.00");
  await page.getByRole("button", { name: "Approve order" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "PLACED" }),
  ).toContainText("₹343.00");
  await expect(page.getByRole("region", { name: "Cart" })).toContainText(
    "Your cart is empty.",
  );
  await expect(page.locator(".composer .mascot")).toHaveAttribute(
    "data-mood",
    "celebrating",
  );
  await page.getByRole("textbox", { name: "Message Genie" }).fill("Continue");
  await expect(page.locator(".composer .mascot")).toHaveAttribute(
    "data-mood",
    "listening",
  );
  await expect(
    page.getByRole("button", { name: "Send message" }),
  ).toBeEnabled();
  await page.reload();
  await expect(
    page.getByRole("paragraph").filter({ hasText: /Order .* is placed/ }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Recent conversations" })
      .getByRole("link", { name: "Something nice" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Clear conversation history", exact: true })
    .click();
  const confirm = page.getByRole("dialog", {
    name: "Clear conversation history?",
  });
  await confirm.getByRole("button", { name: "Keep conversations" }).click();
  await expect(
    page
      .getByRole("region", { name: "Recent conversations" })
      .getByRole("link", { name: "Something nice" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Recent", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Recent conversations", exact: true })
    .getByRole("button", { name: "Clear conversation history" })
    .click();
  await confirm
    .getByRole("button", { name: "Clear history", exact: true })
    .click();
  await expect(confirm).toBeHidden();
  await expect(page).toHaveURL(/\/genie\?new=1$/);
  await page.goto("/genie");
  await page.getByRole("button", { name: "Recent", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Recent conversations", exact: true }),
  ).toContainText("Conversations will appear here.");

  await page.getByRole("button", { name: "Close history" }).click();
  await page.getByRole("link", { name: "My orders", exact: true }).click();
  await expect(
    page.getByText("1 \u00d7 Mysore Masala Dosa", { exact: true }),
  ).toBeVisible();
});
