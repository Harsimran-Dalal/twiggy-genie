import { expect, it } from "vitest";
import { redactLogFields } from "@/lib/log-redaction";

it("removes sensitive fields, configured values, and credential patterns", () => {
  const result = redactLogFields(
    {
      provider: "gemini",
      nested: [{ Authorization: "credential", count: 1 }],
      sessionToken: "hidden",
      detail:
        "Bearer temporary-token postgres://user:pass@example.test/db private-key",
    },
    ["private-key"],
  );
  expect(result).toEqual({
    provider: "gemini",
    nested: [{ Authorization: "[REDACTED]", count: 1 }],
    sessionToken: "[REDACTED]",
    detail: "[REDACTED] [REDACTED] [REDACTED]",
  });
});
