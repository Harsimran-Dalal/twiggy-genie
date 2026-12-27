import nextEnv from "@next/env";
import { Pool } from "pg";
import { ConfigurationError } from "../src/lib/errors";
import { preservePostgresTlsVerification } from "../src/lib/db/connection-string";
import { postgresUrl } from "../src/lib/validators/env";

type DatabaseTarget = "direct" | "runtime" | "test";

const targetVariables = {
  direct: "DATABASE_URL_UNPOOLED",
  runtime: "DATABASE_URL",
  test: "TEST_DATABASE_URL",
} as const;

function databaseIdentity(url: URL) {
  const host = url.hostname.replace(/-pooler(?=\.)/i, "").toLowerCase();
  return `${host}:${url.port || "5432"}${decodeURIComponent(url.pathname)}`;
}

export function parseTestFlag(args: string[], command: string) {
  if (args.length === 0) return false;
  if (args.length === 1 && args[0] === "--test") return true;
  throw new ConfigurationError([`usage: npm run ${command} -- [--test]`]);
}

export function createMaintenancePool(target: DatabaseTarget) {
  nextEnv.loadEnvConfig(process.cwd(), true);
  const variable = targetVariables[target];
  const parsed = postgresUrl.safeParse(process.env[variable]);
  if (!parsed.success) throw new ConfigurationError([variable]);
  const url = new URL(parsed.data);
  if (target !== "runtime" && /-pooler\./i.test(url.hostname)) {
    throw new ConfigurationError([`${variable} must use a direct connection`]);
  }
  if (target === "test") {
    for (const name of [targetVariables.direct, targetVariables.runtime]) {
      const existing = postgresUrl.safeParse(process.env[name]);
      if (
        existing.success &&
        databaseIdentity(new URL(existing.data)) === databaseIdentity(url)
      ) {
        throw new ConfigurationError([
          "TEST_DATABASE_URL must target a separate database",
        ]);
      }
    }
  }
  return new Pool({
    connectionString: preservePostgresTlsVerification(parsed.data),
    connectionTimeoutMillis: 5_000,
    max: 1,
  });
}
