import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDatabase } from "@/lib/db";
import { authenticateSession } from "./credentials";
import { getAuthOrigin, sessionCookie } from "./settings";

export async function requireWebActor() {
  const token = (await cookies()).get(
    sessionCookie(getAuthOrigin()).name,
  )?.value;
  if (!token) redirect("/login");
  const db = getDatabase();
  const actor = await authenticateSession(db, token);
  if (!actor) redirect("/login");
  return { db, actor };
}
