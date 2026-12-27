import "server-only";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import type { LanguageModel } from "ai";
import { getServerEnv, requireSecret } from "@/lib/env";

export function getGenieModel(
  provider: "gemini" | "openrouter",
): LanguageModel {
  const env = getServerEnv();
  if (provider === env.AI_PRIMARY) {
    const google = createGoogleGenerativeAI({
      apiKey: requireSecret(env, "GEMINI_API_KEY"),
    });
    return google(env.GEMINI_MODEL);
  }

  const openrouter = createOpenRouter({
    apiKey: requireSecret(env, "OPENROUTER_API_KEY"),
  });
  return openrouter.chat(env.OPENROUTER_MODEL);
}
