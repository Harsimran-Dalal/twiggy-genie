import "server-only";
import { ConfigurationError } from "@/lib/errors";
import { validateServerEnv } from "@/lib/validators/env";

type ServerEnv = ReturnType<typeof validateServerEnv>;
type SecretName = keyof Pick<
  ServerEnv,
  | "DATABASE_URL"
  | "DATABASE_URL_UNPOOLED"
  | "TEST_DATABASE_URL"
  | "GEMINI_API_KEY"
  | "OPENROUTER_API_KEY"
  | "SESSION_SECRET"
>;

export function getServerEnv() {
  return validateServerEnv(process.env);
}

export function requireSecret(env: ServerEnv, name: SecretName) {
  const value = env[name];
  if (!value) throw new ConfigurationError([name]);
  return value;
}
