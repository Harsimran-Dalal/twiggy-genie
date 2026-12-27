import "server-only";
import { isIP } from "node:net";
import { ConfigurationError } from "@/lib/errors";
import { appOrigin } from "@/lib/validators/env";

export const sessionLifetimeSeconds = 7 * 24 * 60 * 60;
export const evalTokenLifetimeSeconds = 24 * 60 * 60;

export function getAuthOrigin() {
  const result = appOrigin.safeParse(
    process.env.APP_ORIGIN ?? "http://localhost:3000",
  );
  if (!result.success) throw new ConfigurationError(["APP_ORIGIN"]);
  const url = new URL(result.data);
  if (
    url.protocol !== "https:" &&
    (process.env.VERCEL === "1" ||
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
  ) {
    throw new ConfigurationError([
      "APP_ORIGIN must use HTTPS outside localhost",
    ]);
  }
  return result.data;
}

export function getAuthSettings() {
  const origin = getAuthOrigin();
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32)
    throw new ConfigurationError(["SESSION_SECRET"]);
  return { origin, secret, onVercel: process.env.VERCEL === "1" };
}

export function clientNetwork(headers: Headers, onVercel: boolean) {
  if (!onVercel) return "local";
  const ip = headers.get("x-forwarded-for")?.trim();
  return ip && isIP(ip) ? ip.toLowerCase() : "unknown";
}

export function sessionCookie(origin: string) {
  const secure = new URL(origin).protocol === "https:";
  return {
    name: secure ? "__Host-twiggy_session" : "twiggy_session",
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
  };
}
