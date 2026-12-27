import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { POST as issueEvalToken } from "@/app/api/eval/token/route";
import {
  GET as getProfile,
  PATCH as patchProfile,
} from "@/app/api/profile/route";
import { POST as mcp } from "@/app/mcp/route";
import { authenticateBearer, tokenDigest } from "@/lib/auth/credentials";
import * as schema from "@/lib/db/schema";
import { seedCatalogue } from "../../scripts/catalogue-db";
import { readCatalogue } from "../../scripts/catalogue-source";
import { runMcpSmoke } from "../../scripts/mcp-smoke";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ getDatabase: () => db }));

const pg = new PGlite();
const db = drizzle(pg, { schema });
const origin = "https://twiggy.test";
const password = "A fixture password only";
const evalProfile = {
  diet: "veg",
  allergens: ["peanut"],
  city: "Bengaluru",
  budget: 500,
};

beforeAll(async () => {
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("SESSION_SECRET", randomBytes(32).toString("hex"));
  vi.stubEnv("VERCEL", "");
  await migrate(db, { migrationsFolder: "./drizzle" });
}, 30_000);

afterAll(async () => {
  await pg.close();
  vi.unstubAllEnvs();
});

function request(
  path: string,
  method: string,
  data?: unknown,
  options?: { cookie?: string; origin?: string },
) {
  const headers = new Headers();
  if (method !== "GET") headers.set("origin", options?.origin ?? origin);
  if (options?.cookie) headers.set("cookie", options.cookie);
  if (data !== undefined) headers.set("content-type", "application/json");
  return new NextRequest(new URL(path, origin), {
    method,
    headers,
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

async function createAccount(email: string, name = "Example User") {
  const response = await signup(
    request("/api/auth/signup", "POST", {
      email,
      password,
      name,
      city: "Pune",
      diet: "jain",
    }),
  );
  expect(response.status).toBe(201);
  const cookie = response.headers.get("set-cookie")!;
  return { header: cookie, cookie: cookie.split(";")[0] };
}

const bearer = (token: string) =>
  new Headers({ Authorization: `Bearer ${token}` });

async function mint(input: Record<string, unknown> = evalProfile) {
  const response = await issueEvalToken(
    new NextRequest(`${origin}/api/eval/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("set-cookie")).toBeNull();
  expect(response.headers.get("cache-control")).toBe("no-store");
  const body = await response.json();
  expect(body).toEqual({ token: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/) });
  return body.token as string;
}

test("signup creates an Argon2id account, profile and persistent HttpOnly session; login accepts normalized email", async () => {
  const account = await createAccount("Case.User@example.test");
  expect(account.header).toMatch(/^__Host-twiggy_session=/);
  for (const flag of [
    "HttpOnly",
    "Secure",
    "SameSite=lax",
    "Path=/",
    "Max-Age=604800",
  ]) {
    expect(account.header.toLowerCase()).toContain(flag.toLowerCase());
  }
  const [user] = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, "case.user@example.test"));
  expect(user.password_hash).toMatch(/^\$argon2id\$/);
  const [session] = await db
    .select()
    .from(schema.sessions)
    .where(eq(schema.sessions.user_id, user.id));
  expect(session.token_digest).toBe(tokenDigest(account.cookie.split("=")[1]));
  const profile = await getProfile(
    request("/api/profile", "GET", undefined, { cookie: account.cookie }),
  );
  expect(profile.status).toBe(200);
  expect(await profile.json()).toMatchObject({
    name: "Example User",
    email: "case.user@example.test",
    city: "Pune",
    budget: 400,
  });
  const loggedIn = await login(
    request(
      "/api/auth/login",
      "POST",
      { email: "CASE.USER@example.test", password },
      { cookie: account.cookie },
    ),
  );
  expect(loggedIn.status).toBe(200);
  expect(loggedIn.headers.get("set-cookie")).not.toContain(account.cookie);
  expect(
    (
      await getProfile(
        request("/api/profile", "GET", undefined, { cookie: account.cookie }),
      )
    ).status,
  ).toBe(401);
});

test("wrong password and unknown email have the same response; retries are rate limited", async () => {
  await createAccount("password@example.test");
  const attempt = (email: string) =>
    login(request("/api/auth/login", "POST", { email, password: "incorrect" }));
  const invalid = await attempt("password@example.test");
  const missing = await attempt("absent@example.test");
  expect(invalid.status).toBe(401);
  expect(missing.status).toBe(401);
  expect(await invalid.json()).toEqual(await missing.json());
  for (let index = 1; index < 8; index++)
    expect((await attempt("password@example.test")).status).toBe(401);
  const limited = await attempt("password@example.test");
  expect(limited.status).toBe(429);
  expect(limited.headers.get("Retry-After")).toBe("900");
});

test("profile editing is bound to the signed-in user and enforces the configured origin", async () => {
  const first = await createAccount("first@example.test", "First User");
  const second = await createAccount("second@example.test", "Second User");
  const [{ id }] = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, "second@example.test"));
  const ownRequest = (body: unknown) =>
    request("/api/profile", "PATCH", body, { cookie: first.cookie });

  expect(
    (await patchProfile(ownRequest({ userId: id, name: "Spoofed" }))).status,
  ).toBe(400);
  expect(
    (
      await patchProfile(
        request(
          "/api/profile",
          "PATCH",
          { name: "Blocked" },
          {
            cookie: first.cookie,
            origin: "https://elsewhere.test",
          },
        ),
      )
    ).status,
  ).toBe(403);
  expect(
    (await patchProfile(ownRequest({ email: "new@example.test" }))).status,
  ).toBe(403);
  const edited = await patchProfile(
    ownRequest({
      name: "Updated User",
      email: "new@example.test",
      currentPassword: password,
      city: "Delhi",
      address: "Simulator address",
      latitude: 28.6,
      longitude: 77.2,
      allergens: ["Peanuts"],
      budget: 500.25,
      preferredCuisines: ["North Indian"],
    }),
  );
  expect(edited.status).toBe(200);
  expect(await edited.json()).toMatchObject({
    name: "Updated User",
    email: "new@example.test",
    budget: 500.25,
    allergens: ["peanut"],
    preferredCuisines: ["North Indian"],
    city: "Delhi",
  });
  const ownRead = await getProfile(
    request(`/api/profile?userId=${id}`, "GET", undefined, {
      cookie: first.cookie,
    }),
  );
  expect(await ownRead.json()).toMatchObject({ name: "Updated User" });
  const otherRead = await getProfile(
    request("/api/profile", "GET", undefined, { cookie: second.cookie }),
  );
  expect(await otherRead.json()).toMatchObject({
    name: "Second User",
    email: "second@example.test",
  });
});

test("logout revokes the stored session, clears the cookie and cannot be triggered cross-origin", async () => {
  const account = await createAccount("logout@example.test");
  const cookie = account.cookie;
  expect(
    (
      await logout(
        request("/api/auth/logout", "POST", undefined, {
          cookie,
          origin: "https://elsewhere.test",
        }),
      )
    ).status,
  ).toBe(403);
  expect(
    (await getProfile(request("/api/profile", "GET", undefined, { cookie })))
      .status,
  ).toBe(200);
  const result = await logout(
    request("/api/auth/logout", "POST", undefined, { cookie }),
  );
  expect(result.status).toBe(200);
  expect(result.headers.get("set-cookie")).toContain("Max-Age=0");
  expect(
    (await getProfile(request("/api/profile", "GET", undefined, { cookie })))
      .status,
  ).toBe(401);
});

test("expired browser sessions are denied", async () => {
  const account = await createAccount("expires@example.test");
  await db
    .update(schema.sessions)
    .set({
      created_at: new Date(Date.now() - 10_000),
      expires_at: new Date(Date.now() - 1000),
    })
    .where(
      eq(
        schema.sessions.token_digest,
        tokenDigest(account.cookie.split("=")[1]),
      ),
    );
  const response = await getProfile(
    request("/api/profile", "GET", undefined, { cookie: account.cookie }),
  );
  expect(response.status).toBe(401);
});

test("identical public requests mint distinct users with digest-only tokens and city defaults", async () => {
  const first = await mint();
  const second = await mint();
  expect(first).not.toBe(second);
  const [one, two] = await Promise.all([
    authenticateBearer(db, bearer(first)),
    authenticateBearer(db, bearer(second)),
  ]);
  expect(one?.scope).toBe("evaluation");
  expect(two?.scope).toBe("evaluation");
  expect(one?.userId).not.toBe(two?.userId);
  const [row] = await db
    .select()
    .from(schema.apiTokens)
    .where(eq(schema.apiTokens.user_id, one!.userId));
  expect(row.token_digest).toBe(tokenDigest(first));
  const [profile] = await db
    .select()
    .from(schema.userProfiles)
    .where(eq(schema.userProfiles.user_id, one!.userId));
  expect(profile).toMatchObject({
    city: "Bengaluru",
    latitude: 12.9716,
    longitude: 77.5946,
    budget_paise: 50_000,
  });
  for (const diet of ["jain", "eggetarian", "nonveg"]) {
    const token = await mint({ diet, city: "Chennai", allergens: [] });
    const principal = await authenticateBearer(db, bearer(token));
    const [row] = await db
      .select()
      .from(schema.userProfiles)
      .where(eq(schema.userProfiles.user_id, principal!.userId));
    expect(row).toMatchObject({ diet, budget_paise: 40_000 });
  }
  const webRead = await getProfile(
    request("/api/profile", "GET", undefined, {
      cookie: `__Host-twiggy_session=${first}`,
    }),
  );
  expect(webRead.status).toBe(401);
});

test("MCP rejects invalid and expired bearer tokens before protocol dispatch", async () => {
  const invalid = randomBytes(32).toString("base64url");
  const invoke = (token: string) =>
    mcp(
      new Request(`${origin}/mcp`, { method: "POST", headers: bearer(token) }),
    );
  const response = await invoke(invalid);
  expect(response.status).toBe(401);
  expect(response.headers.get("www-authenticate")).toBe("Bearer");
  const expired = await mint();
  await db
    .update(schema.apiTokens)
    .set({
      created_at: new Date(Date.now() - 10_000),
      expires_at: new Date(Date.now() - 1000),
    })
    .where(eq(schema.apiTokens.token_digest, tokenDigest(expired)));
  expect((await invoke(expired)).status).toBe(401);
  const valid = await mint();
  const headers = bearer(valid);
  headers.set("origin", "https://elsewhere.test");
  expect(
    (await mcp(new Request(`${origin}/mcp`, { method: "POST", headers })))
      .status,
  ).toBe(403);
  const initialize = await mcp(
    new Request(`${origin}/mcp`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${valid}`,
        Origin: origin,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "test", version: "1.0.0" },
        },
      }),
    }),
  );
  expect(initialize.status).toBe(200);
  expect(initialize.headers.has("mcp-session-id")).toBe(false);
  await db
    .update(schema.apiTokens)
    .set({ revoked_at: new Date() })
    .where(eq(schema.apiTokens.token_digest, tokenDigest(valid)));
  const followup = await mcp(
    new Request(`${origin}/mcp`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${valid}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
    }),
  );
  expect(followup.status).toBe(401);
});

test("the competition smoke completes against real Streamable HTTP route handlers", async () => {
  await seedCatalogue(drizzle(pg), await readCatalogue());
  const server = createServer(async (incoming, outgoing) => {
    const chunks: Buffer[] = [];
    for await (const chunk of incoming) chunks.push(Buffer.from(chunk));
    try {
      const url = new URL(incoming.url ?? "/", origin);
      const forwarded = new NextRequest(url, {
        method: incoming.method,
        headers: new Headers(incoming.headers as Record<string, string>),
        body: chunks.length
          ? Buffer.concat(chunks).toString("utf8")
          : undefined,
      });
      const response =
        url.pathname === "/mcp"
          ? await mcp(forwarded)
          : url.pathname === "/api/eval/token"
            ? await issueEvalToken(forwarded)
            : new Response(null, { status: 404 });
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      outgoing.writeHead(500).end();
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject).listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address() as AddressInfo;
  try {
    await runMcpSmoke(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    });
  }
}, 30_000);
