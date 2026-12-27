import { expect, test } from "vitest";
import {
  preservePostgresTlsVerification,
  runtimePostgresConnection,
} from "@/lib/db/connection-string";

test("hosted Neon requires pooling and verifies the certificate and hostname", () => {
  expect(() =>
    runtimePostgresConnection(
      "postgresql://example.us-east-1.aws.neon.tech/twiggy",
      true,
    ),
  ).toThrow("pooled");
  const url = new URL(
    runtimePostgresConnection(
      "postgresql://example-pooler.us-east-1.aws.neon.tech/twiggy?sslmode=require&uselibpqcompat=true",
      true,
    ),
  );
  expect(url.searchParams.get("sslmode")).toBe("verify-full");
  expect(
    runtimePostgresConnection("postgresql://127.0.0.1/twiggy", false),
  ).toBe("postgresql://127.0.0.1/twiggy");
});

const fixture =
  "postgresql://fixture:encoded%40password@db.example.test:5432/twiggy";

test.each(["prefer", "require", "verify-ca"])(
  "keeps full verification for the node-postgres %s alias",
  (mode) => {
    const original = `${fixture}?sslmode=${mode}&channel_binding=require&application_name=twiggy`;
    const result = new URL(preservePostgresTlsVerification(original));
    expect(result.searchParams.get("sslmode")).toBe("verify-full");
    expect(result.searchParams.get("channel_binding")).toBe("require");
    expect(result.searchParams.get("application_name")).toBe("twiggy");
    expect(result.password).toBe("encoded%40password");
  },
);

test.each([
  "",
  "?sslmode=disable",
  "?sslmode=verify-full",
  "?sslmode=require&uselibpqcompat=true",
])("preserves explicit or unspecified connection settings %s", (query) => {
  const original = fixture + query;
  expect(preservePostgresTlsVerification(original)).toBe(original);
});

test("uses the same last value as the installed pg connection-string parser", () => {
  const result = preservePostgresTlsVerification(
    `${fixture}?sslmode=disable&sslmode=require`,
  );
  expect(new URL(result).searchParams.getAll("sslmode")).toEqual([
    "verify-full",
  ]);
});
