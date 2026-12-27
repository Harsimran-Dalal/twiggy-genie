import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { AuthDatabase } from "@/lib/auth/database";
import { conversations, messages, toolExecutions } from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import type { Attempt, GenieContext } from "@/types/genie";

export function genieStore(db: AuthDatabase, userId: string) {
  const belongs = (conversationId: string) =>
    and(
      eq(conversations.id, conversationId),
      eq(conversations.user_id, userId),
    );
  const history = async (reader: Pick<AuthDatabase, "select">, id: string) => {
    const rows = await reader
      .select({
        role: messages.role,
        content: messages.text,
        dishIds: sql<string[] | null>`${messages.genie_metrics}->'dishIds'`,
      })
      .from(messages)
      .where(
        and(eq(messages.conversation_id, id), eq(messages.user_id, userId)),
      )
      .orderBy(desc(messages.created_at), desc(messages.id))
      .limit(16);
    return rows.reverse();
  };
  return {
    async clearHistory() {
      return db.transaction(async (tx) => {
        const owned = eq(conversations.user_id, userId);
        const rows = await tx
          .select({
            id: conversations.id,
            busy: sql<boolean>`coalesce(${conversations.active_until} > clock_timestamp(), false)`,
          })
          .from(conversations)
          .where(owned)
          .orderBy(conversations.id)
          .for("update");
        if (rows.some((row) => row.busy))
          throw new ApiError(
            "TURN_IN_PROGRESS",
            409,
            "Wait for Genie to finish responding before clearing history.",
          );
        if (!rows.length) return;
        await tx.delete(conversations).where(
          and(
            owned,
            inArray(
              conversations.id,
              rows.map((row) => row.id),
            ),
          ),
        );
      });
    },
    async recent() {
      return db
        .select({
          id: conversations.id,
          title: sql<string>`coalesce((
            select left(m.text, 70) from messages m
            where m.conversation_id = "conversations"."id"
              and m.user_id = ${userId} and m.role = 'user'
            order by m.created_at, m.id limit 1
          ), 'New chat')`,
        })
        .from(conversations)
        .where(eq(conversations.user_id, userId))
        .orderBy(desc(conversations.updated_at), desc(conversations.id))
        .limit(8);
    },
    async load(id: string) {
      const [row] = await db
        .select({ id: conversations.id, context: conversations.genie_context })
        .from(conversations)
        .where(belongs(id));
      return row
        ? {
            id: row.id,
            history: await history(db, row.id),
            lastOrderId: row.context.lastOrderId,
          }
        : null;
    },
    async latest() {
      const [row] = await db
        .select({ id: conversations.id, context: conversations.genie_context })
        .from(conversations)
        .where(eq(conversations.user_id, userId))
        .orderBy(desc(conversations.updated_at))
        .limit(1);
      return row
        ? {
            id: row.id,
            history: await history(db, row.id),
            lastOrderId: row.context.lastOrderId,
          }
        : null;
    },
    async begin(id: string, turn: string, text: string) {
      return db.transaction(async (tx) => {
        await tx
          .insert(conversations)
          .values({ id, user_id: userId })
          .onConflictDoNothing();
        const [row] = await tx
          .select({
            context: conversations.genie_context,
            busy: sql<boolean>`coalesce(${conversations.active_until} > clock_timestamp(), false)`,
          })
          .from(conversations)
          .where(belongs(id))
          .for("update");
        if (!row)
          throw new ApiError(
            "CONVERSATION_NOT_FOUND",
            404,
            "Conversation not found.",
          );
        const [existing] = await tx
          .select({ id: messages.id })
          .from(messages)
          .where(
            and(
              eq(messages.conversation_id, id),
              eq(messages.user_id, userId),
              eq(messages.client_turn_id, turn),
            ),
          );
        if (existing)
          throw new ApiError(
            "TURN_ALREADY_USED",
            409,
            "This message was already submitted. Refresh the chat to review its result.",
          );
        if (row.busy)
          throw new ApiError(
            "TURN_IN_PROGRESS",
            409,
            "Wait for the current response to finish.",
          );
        const previous = await history(tx, id);
        const [message] = await tx
          .insert(messages)
          .values({
            conversation_id: id,
            user_id: userId,
            role: "user",
            client_turn_id: turn,
            text,
          })
          .returning({ id: messages.id });
        await tx
          .update(conversations)
          .set({
            active_turn_id: turn,
            active_until: sql`clock_timestamp() + interval '90 seconds'`,
            updated_at: sql`clock_timestamp()`,
          })
          .where(belongs(id));
        return {
          context: row.context,
          history: previous.map(({ role, content }) => ({ role, content })),
          messageId: message.id,
        };
      });
    },
    async checkpoint(id: string, turn: string, context: GenieContext) {
      const [saved] = await db
        .update(conversations)
        .set({ genie_context: context })
        .where(and(belongs(id), eq(conversations.active_turn_id, turn)))
        .returning({ id: conversations.id });
      if (!saved)
        throw new ApiError("TURN_EXPIRED", 409, "Start a new chat turn.");
    },
    async finish(
      id: string,
      turn: string,
      context: GenieContext,
      text: string,
      metrics: {
        latencyMs: number;
        toolCalls: number;
        attempts: Attempt[];
        dishIds?: string[];
      },
    ) {
      await db.transaction(async (tx) => {
        const [saved] = await tx
          .update(conversations)
          .set({
            genie_context: context,
            active_turn_id: null,
            active_until: null,
            updated_at: sql`clock_timestamp()`,
          })
          .where(and(belongs(id), eq(conversations.active_turn_id, turn)))
          .returning({ id: conversations.id });
        if (!saved) return;
        await tx.insert(messages).values({
          conversation_id: id,
          user_id: userId,
          role: "assistant",
          text,
          genie_metrics: metrics,
        });
      });
    },
    async startTool(
      id: string,
      messageId: string,
      action: string,
      name: string,
      mutation: boolean,
    ) {
      const [row] = await db
        .insert(toolExecutions)
        .values({
          conversation_id: id,
          user_id: userId,
          message_id: messageId,
          action_key: action,
          tool_name: name,
          mutation,
        })
        .onConflictDoNothing()
        .returning({ id: toolExecutions.id });
      if (!row)
        throw new ApiError(
          "TOOL_ALREADY_USED",
          409,
          "This tool action was already submitted.",
        );
      return row.id;
    },
    async finishTool(id: string, duration: number, code?: string) {
      await db
        .update(toolExecutions)
        .set({
          status: code ? "failed" : "succeeded",
          error_code: code,
          duration_ms: duration,
          finished_at: sql`clock_timestamp()`,
        })
        .where(
          and(eq(toolExecutions.id, id), eq(toolExecutions.user_id, userId)),
        );
    },
  };
}
export type GenieStore = ReturnType<typeof genieStore>;
