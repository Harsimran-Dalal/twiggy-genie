import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { readJson } from "@/lib/request-json";
import { apiFailure, apiJson } from "@/lib/api-response";
import { getDatabase } from "@/lib/db";
import { ApiError } from "@/lib/errors";
import {
  evalTokenInput,
  loginInput,
  profileInput,
  signupInput,
} from "@/lib/validators/auth";
import {
  editProfile,
  issueEvaluationToken,
  login,
  readProfile,
  signup,
} from "./accounts";
import { requireSession, revokeSession } from "./credentials";
import { rateLimit } from "./rate-limit";
import {
  clientNetwork,
  getAuthSettings,
  sessionCookie,
  sessionLifetimeSeconds,
} from "./settings";

function setSession(origin: string, token: string, status = 200) {
  const response = NextResponse.json(
    { ok: true },
    { status, headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set({
    ...sessionCookie(origin),
    value: token,
    maxAge: token ? sessionLifetimeSeconds : 0,
  });
  return response;
}

type Action =
  "signup" | "login" | "logout" | "readProfile" | "editProfile" | "evalToken";

export async function handleAuthRequest(action: Action, request: NextRequest) {
  try {
    const settings = getAuthSettings();
    const { origin, secret, onVercel } = settings;
    if (
      action !== "evalToken" &&
      action !== "readProfile" &&
      request.headers.get("origin") !== origin
    ) {
      throw new ApiError(
        "INVALID_ORIGIN",
        403,
        "This request origin is not allowed.",
      );
    }
    const db = getDatabase();
    const network = clientNetwork(request.headers, onVercel);
    const cookie = request.cookies.get(sessionCookie(origin).name)?.value;
    switch (action) {
      case "signup": {
        await rateLimit(db, secret, "signup-network", network, 10);
        const input = await readJson(request, signupInput);
        return setSession(origin, await signup(db, input, cookie), 201);
      }
      case "login": {
        await rateLimit(db, secret, "login-network", network, 60);
        const input = await readJson(request, loginInput);
        await rateLimit(
          db,
          secret,
          "login-account-network",
          JSON.stringify([network, input.email]),
          8,
        );
        await rateLimit(db, secret, "login-account", input.email, 30);
        return setSession(origin, await login(db, input, cookie));
      }
      case "logout":
        await revokeSession(db, cookie);
        return setSession(origin, "");
      case "readProfile": {
        const principal = await requireSession(db, cookie);
        return apiJson(await readProfile(db, principal));
      }
      case "editProfile": {
        const principal = await requireSession(db, cookie);
        await rateLimit(db, secret, "profile-user", principal.userId, 30);
        return apiJson(
          await editProfile(
            db,
            principal,
            await readJson(request, profileInput),
          ),
        );
      }
      case "evalToken": {
        await rateLimit(db, secret, "eval-network", network, 120);
        const token = await issueEvaluationToken(
          db,
          await readJson(request, evalTokenInput),
        );
        return apiJson({ token });
      }
    }
  } catch (error) {
    return apiFailure(error);
  }
}
