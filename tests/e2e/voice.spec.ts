import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("voice denial, editable dictation and read aloud work without submitting an approval", async ({
  page,
}) => {
  test.setTimeout(65_000);
  test.skip(
    process.env.TWIGGY_RUN_CHECKOUT_E2E !== "1",
    "Requires seeded disposable PostgreSQL.",
  );
  await page.addInitScript(() => {
    let attempts = 0;
    class SpeechFixture {
      lang = "";
      onend: () => void = () => {};
      onerror: (error: { error: string }) => void = () => {};
      onresult: (event: { results: { transcript: string }[][] }) => void =
        () => {};
      start() {
        document.documentElement.dataset.recognitionLang = this.lang;
        setTimeout(() => {
          if (attempts++ === 0) this.onerror({ error: "not-allowed" });
          else {
            this.onresult({ results: [[{ transcript: "Haan order kar do" }]] });
            this.onend();
          }
        }, 50);
      }
      abort() {
        this.onend();
      }
    }
    Object.defineProperty(window, "SpeechRecognition", {
      value: SpeechFixture,
    });
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        speak(utterance: SpeechSynthesisUtterance) {
          document.documentElement.dataset.speakLang = utterance.lang;
        },
        cancel() {
          document.documentElement.dataset.speakStopped = "yes";
        },
      },
    });
  });
  await page.goto("/");
  const ok = await page.evaluate(async (email) => {
    const headers = { "Content-Type": "application/json" };
    const a = await fetch("/api/auth/signup", {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: "Voice tester",
        email,
        password: "Disposable voice password",
        city: "Bengaluru",
        diet: "veg",
      }),
    });
    const b = await fetch("/api/profile", {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        address: "Simulator address",
        latitude: 12.9716,
        longitude: 77.5946,
        budget: 1000,
      }),
    });
    return a.ok && b.ok;
  }, `${randomUUID()}@example.test`);
  expect(ok).toBe(true);
  await page.goto("/genie?new=1");
  const message = page.getByLabel("Message Genie");
  const send = async (text: string) => {
    await message.fill(text);
    await page
      .getByRole("button", { name: "Send message", exact: true })
      .click();
  };
  await send("Add D0001");
  await expect(
    page.getByRole("region", { name: "Cart", exact: true }),
  ).toContainText("Mysore Masala Dosa");
  await send("Checkout");
  await expect(
    page.getByRole("region", { name: "Order preview", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Voice language").selectOption("hi-IN");
  await page.getByRole("button", { name: "Voice input", exact: true }).click();
  await expect(
    page.getByText(/Microphone permission was denied/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Voice input", exact: true }).click();
  await expect(message).toHaveValue("Haan order kar do");
  await expect(page.locator("html")).toHaveAttribute(
    "data-recognition-lang",
    "hi-IN",
  );
  await expect(
    page.getByRole("region", { name: "Current order", exact: true }),
  ).toHaveCount(0);
  await message.press("End");
  await message.press(".");
  await expect(message).toHaveValue("Haan order kar do.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByText(/type your approval separately/)).toBeVisible();
  await page.getByRole("button", { name: "Read Genie reply aloud" }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-speak-lang",
    "hi-IN",
  );
  await page.getByRole("button", { name: "Stop speaking" }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-speak-stopped",
    "yes",
  );
  const statusStream = page.waitForResponse(
    (res) =>
      res.url().includes("/api/orders/") && res.url().endsWith("/events"),
  );
  await page
    .getByRole("button", { name: "Approve order", exact: true })
    .click();
  expect((await statusStream).headers()["content-type"]).toContain(
    "text/event-stream",
  );
  await expect(page.getByText("Live updates", { exact: false })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Current order", exact: true }),
  ).toContainText("PLACED");
  await expect(
    page.getByRole("list", { name: "Order progress" }),
  ).toBeVisible();
  await expect(page.getByText(/Estimated arrival/)).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Current order", exact: true }),
  ).toContainText("ACCEPTED", { timeout: 41000 });
});
