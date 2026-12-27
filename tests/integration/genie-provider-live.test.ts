import { loadEnvConfig } from "@next/env";
import { expect, test, vi } from "vitest";
import { streamProvider } from "@/lib/ai/provider";

vi.mock("server-only", () => ({}));

test
  .skipIf(process.env.TWIGGY_RUN_LIVE_AI !== "1")
  .each(["gemini", "openrouter"] as const)(
  "streams with the configured live %s model",
  async (provider) => {
    loadEnvConfig(process.cwd());
    const key = provider === "gemini" ? "GEMINI_API_KEY" : "OPENROUTER_API_KEY";
    if (!process.env[key]?.trim())
      throw new Error(`${key} is required for this opt-in test.`);
    let text = "";
    let requested = 0;
    await streamProvider(provider, {
      descriptions: {
        search_restaurants: "Search restaurants",
        get_menu: "Get the menu",
        view_cart: "View the cart",
      },
      instructions: "Reply with the single word ready. Tools are unnecessary.",
      messages: [{ role: "user", content: "Are you ready?" }],
      signal: AbortSignal.timeout(20_000),
      execute: async () => ({}),
      text: (delta) => {
        text += delta;
      },
      request() {
        requested += 1;
      },
      actualModel() {},
      usage() {},
    }).catch(() => {
      throw new Error(
        `${provider} did not complete its live stream. Check the provider quota and project configuration.`,
      );
    });
    expect(requested).toBeGreaterThan(0);
    expect(text.trim().length).toBeGreaterThan(0);
  },
  23_000,
);
