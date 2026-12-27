import "server-only";
import { redactLogFields, type LogFields } from "@/lib/log-redaction";

const secretNames = [
  "GEMINI_API_KEY",
  "OPENROUTER_API_KEY",
  "DATABASE_URL",
  "DATABASE_URL_UNPOOLED",
  "TEST_DATABASE_URL",
  "SESSION_SECRET",
] as const;

export function log(
  level: "info" | "warn" | "error",
  event: string,
  fields: LogFields = {},
) {
  const secrets = secretNames.flatMap((name) => {
    const value = process.env[name];
    return value ? [value] : [];
  });
  const record = redactLogFields({ event, fields }, secrets);
  console[level](
    JSON.stringify({ timestamp: new Date().toISOString(), level, ...record }),
  );
}
