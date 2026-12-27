import { expect, test } from "@playwright/test";
test("Genie welcomes once, responds to a click and listens while typing", async ({
  page,
}) => {
  await page.goto("/");
  const genie = page.locator(".stage .mascot");
  await expect(genie.locator(".genie-speech")).toHaveText(
    "Hi, I'm Genie!How can I help you today?",
  );
  await page.getByRole("button", { name: "Wave to Genie" }).click();
  await expect(genie).toHaveAttribute("data-mood", "playful");
  await page.reload();
  await page.getByLabel("Tell Genie your craving").fill("A snack");
  await expect(genie).toHaveAttribute("data-mood", "listening");
  await page.getByLabel("Tell Genie your craving").clear();
  await expect(genie).toHaveAttribute("data-mood", "idle");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(genie.locator("canvas")).toHaveCount(0);
  await expect(genie.locator("img")).toHaveCSS("opacity", "1");
});
test("mobile Genie keeps its static artwork and interaction without WebGL", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, ...args: unknown[]) {
        return type === "webgl2"
          ? null
          : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto("/");
  const genie = page.locator(".stage .mascot");
  await genie.scrollIntoViewIfNeeded();
  await expect(genie.locator(".genie-speech")).toBeVisible();
  await expect
    .poll(() =>
      genie
        .locator("img")
        .evaluate((img) => (img as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(genie.locator("img")).toHaveCSS("opacity", "1");
  await expect(genie.locator("canvas")).toHaveCount(0);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBe(0);
});
