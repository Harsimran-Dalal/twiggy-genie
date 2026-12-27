import { describe, expect, it } from "vitest";
import { validateServerEnv } from "@/lib/validators/env";

describe("environment validation", () => {
  it("allows a credential-free foundation and defaults to free inference", () => {
    expect(
      validateServerEnv({ GEMINI_API_KEY: "", DATABASE_URL: "" }),
    ).toMatchObject({
      GEMINI_API_KEY: undefined,
      DATABASE_URL: undefined,
      GEMINI_MODEL: "gemini-3.1-flash-lite",
      OPENROUTER_MODEL: "openrouter/free",
      FREE_MODE_ONLY: true,
    });
  });

  it("rejects model overrides and disabling free-only mode", () => {
    expect(() =>
      validateServerEnv({
        OPENROUTER_MODEL: "unapproved-model",
        FREE_MODE_ONLY: "false",
      }),
    ).toThrow("OPENROUTER_MODEL, FREE_MODE_ONLY");
  });

  it("reports invalid configuration by key without its secret value", () => {
    const invalidValue = "https://dummy-user:dummy-password@example.test/db";
    expect(() => validateServerEnv({ DATABASE_URL: invalidValue })).toThrow(
      /^Missing or invalid configuration: DATABASE_URL$/,
    );
  });

  it("requires an origin without credentials, path or query", () => {
    expect(
      validateServerEnv({ APP_ORIGIN: "https://example.test/" }),
    ).toMatchObject({ APP_ORIGIN: "https://example.test" });
    expect(() =>
      validateServerEnv({ APP_ORIGIN: "https://example.test/path" }),
    ).toThrow(/APP_ORIGIN/);
  });
});
