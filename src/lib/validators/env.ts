import { z } from "zod";
import { ConfigurationError } from "@/lib/errors";

export const postgresUrl = z.url({ protocol: /^postgres(?:ql)?$/ });

const optionalValue = (schema: z.ZodType<string>) =>
  z.preprocess(
    (value) => (value === "" ? undefined : value),
    schema.optional(),
  );

export const appOrigin = z
  .url({ protocol: /^https?$/ })
  .refine((value) => {
    const url = new URL(value);
    return (
      url.username === "" &&
      url.password === "" &&
      url.pathname === "/" &&
      url.search === "" &&
      url.hash === ""
    );
  })
  .transform((value) => new URL(value).origin);

const serverEnvSchema = z.object({
  GEMINI_API_KEY: optionalValue(z.string().trim().min(1)),
  GEMINI_MODEL: z
    .literal("gemini-3.1-flash-lite")
    .default("gemini-3.1-flash-lite"),
  OPENROUTER_API_KEY: optionalValue(z.string().trim().min(1)),
  OPENROUTER_MODEL: z.literal("openrouter/free").default("openrouter/free"),
  AI_PRIMARY: z.literal("gemini").default("gemini"),
  AI_FALLBACK: z.literal("openrouter").default("openrouter"),
  FREE_MODE_ONLY: z
    .literal("true")
    .default("true")
    .transform(() => true),
  DATABASE_URL: optionalValue(postgresUrl),
  DATABASE_URL_UNPOOLED: optionalValue(postgresUrl),
  TEST_DATABASE_URL: optionalValue(postgresUrl),
  SESSION_SECRET: optionalValue(z.string().min(32)),
  APP_ORIGIN: appOrigin.default("http://localhost:3000"),
});

export function validateServerEnv(source: Record<string, string | undefined>) {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    const names = result.error.issues.map((issue) => issue.path.join("."));
    throw new ConfigurationError(names);
  }
  return result.data;
}
