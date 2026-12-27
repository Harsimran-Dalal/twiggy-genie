import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { apiFailure, apiJson } from "@/lib/api-response";
import { chatInput } from "@/lib/ai/intent";
import { connectGenieMcp } from "@/lib/ai/mcp-client";
import { streamProvider } from "@/lib/ai/provider";
import { genieStore } from "@/lib/ai/store";
import { runGenieTurn } from "@/lib/ai/turn";
import {
  authenticateBearer,
  readBearerToken,
  requireSession,
} from "@/lib/auth/credentials";
import { issueGenieToken } from "@/lib/auth/genie-token";
import { rateLimit } from "@/lib/auth/rate-limit";
import { getAuthSettings, sessionCookie } from "@/lib/auth/settings";
import { getDatabase } from "@/lib/db";
import { latestRepeatableOrder } from "@/lib/commerce/orders";
import { ApiError } from "@/lib/errors";
import { readJson } from "@/lib/request-json";
import { postgresUrl } from "@/lib/validators/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function DELETE(request: NextRequest) {
  try {
    const { origin } = getAuthSettings();
    if (request.headers.get("origin") !== origin)
      throw new ApiError(
        "INVALID_ORIGIN",
        403,
        "This request origin is not allowed.",
      );
    const db = getDatabase();
    const actor = await requireSession(
      db,
      request.cookies.get(sessionCookie(origin).name)?.value,
    );
    await genieStore(db, actor.userId).clearHistory();
    return apiJson({ cleared: true });
  } catch (error) {
    return apiFailure(error);
  }
}

async function evaluationActor(
  request: NextRequest,
  db: ReturnType<typeof getDatabase>,
  origin: string,
) {
  const key = process.env.TWIGGY_EVAL_CHAT_KEY;
  const supplied = request.headers.get("x-twiggy-eval-key") ?? "";
  const expected = Buffer.from(key ?? "");
  const received = Buffer.from(supplied);
  const databaseUrl = postgresUrl.safeParse(process.env.DATABASE_URL);
  const loopback = (url: string) =>
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
  if (
    !databaseUrl.success ||
    !loopback(databaseUrl.data) ||
    !loopback(origin) ||
    !loopback(request.url) ||
    expected.length < 32 ||
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  ) {
    throw new ApiError("UNAUTHENTICATED", 401, "Sign in to continue.");
  }
  const actor = await authenticateBearer(db, request.headers);
  if (actor?.scope !== "evaluation")
    throw new ApiError("UNAUTHENTICATED", 401, "Sign in to continue.");
  return actor;
}

export async function POST(request: NextRequest) {
  try {
    if (process.env.VERCEL && request.headers.has("authorization"))
      throw new ApiError("UNAUTHENTICATED", 401, "Sign in to continue.");
    const { origin, secret } = getAuthSettings();
    if (request.headers.get("origin") !== origin) {
      throw new ApiError(
        "INVALID_ORIGIN",
        403,
        "This request origin is not allowed.",
      );
    }
    const input = await readJson(request, chatInput);
    const db = getDatabase();
    const evaluationToken = readBearerToken(request.headers);
    const actor = request.headers.has("authorization")
      ? await evaluationActor(request, db, origin)
      : await requireSession(
          db,
          request.cookies.get(sessionCookie(origin).name)?.value,
        );
    await rateLimit(db, secret, "genie-user", actor.userId, 30);
    const store = genieStore(db, actor.userId);
    const initial = await store.begin(
      input.conversation_id,
      input.turn_id,
      input.message,
    );
    const disconnect = new AbortController();
    const signal = AbortSignal.any([
      request.signal,
      disconnect.signal,
      AbortSignal.timeout(46_000),
    ]);
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let credential: Awaited<ReturnType<typeof issueGenieToken>> | undefined;
        try {
          await runGenieTurn({
            input,
            initial,
            store,
            owner: actor.userId,
            secret,
            signal,
            provider: streamProvider,
            repeatableOrder: () => latestRepeatableOrder(db, actor),
            async connect() {
              if (evaluationToken)
                return connectGenieMcp(origin, evaluationToken, signal);
              if (!("sessionId" in actor))
                throw new ApiError(
                  "UNAUTHENTICATED",
                  401,
                  "Sign in to continue.",
                );
              credential = await issueGenieToken(db, actor);
              return connectGenieMcp(origin, credential.token, signal);
            },
            emit(event) {
              if (!disconnect.signal.aborted) {
                controller.enqueue(
                  encoder.encode(
                    `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`,
                  ),
                );
              }
            },
          });
        } finally {
          await credential?.revoke().catch(() => {});
          if (!disconnect.signal.aborted) controller.close();
        }
      },
      cancel() {
        disconnect.abort();
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return apiFailure(error);
  }
}
