import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { instant } from "./columns";
import { users } from "./identity";
import type { Attempt, GenieContext } from "@/types/genie";

export const messageRole = pgEnum("message_role", ["user", "assistant"]);
export const toolExecutionStatus = pgEnum("tool_execution_status", [
  "started",
  "succeeded",
  "failed",
]);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid().defaultRandom().primaryKey(),
    user_id: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    created_at: instant().defaultNow().notNull(),
    updated_at: instant().defaultNow().notNull(),
    genie_context: jsonb()
      .$type<GenieContext>()
      .notNull()
      .default({ state: "IDLE", constraints: {} }),
    active_turn_id: uuid(),
    active_until: instant(),
  },
  (table) => [
    unique("conversations_id_owner_key").on(table.id, table.user_id),
    index("conversations_user_recent_idx").on(
      table.user_id,
      table.updated_at.desc(),
    ),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: uuid().defaultRandom().primaryKey(),
    conversation_id: uuid().notNull(),
    user_id: uuid().notNull(),
    role: messageRole().notNull(),
    client_turn_id: uuid(),
    text: text().notNull(),
    genie_metrics: jsonb().$type<{
      latencyMs: number;
      toolCalls: number;
      attempts: Attempt[];
      dishIds?: string[];
    }>(),
    created_at: instant().defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      name: "messages_conversation_owner_fk",
      columns: [table.conversation_id, table.user_id],
      foreignColumns: [conversations.id, conversations.user_id],
    }).onDelete("cascade"),
    unique("messages_id_conversation_owner_key").on(
      table.id,
      table.conversation_id,
      table.user_id,
    ),
    unique("messages_conversation_turn_key").on(
      table.conversation_id,
      table.client_turn_id,
    ),
    index("messages_conversation_timeline_idx").on(
      table.conversation_id,
      table.created_at,
      table.id,
    ),
    check(
      "messages_turn_matches_role",
      sql`(${table.role} = 'user' AND ${table.client_turn_id} IS NOT NULL) OR
        (${table.role} = 'assistant' AND ${table.client_turn_id} IS NULL)`,
    ),
  ],
);

export const toolExecutions = pgTable(
  "tool_executions",
  {
    id: uuid().defaultRandom().primaryKey(),
    conversation_id: uuid().notNull(),
    user_id: uuid().notNull(),
    message_id: uuid().notNull(),
    action_key: text().notNull(),
    tool_name: text().notNull(),
    mutation: boolean().notNull(),
    status: toolExecutionStatus().notNull().default("started"),
    duration_ms: integer(),
    error_code: text(),
    summary: jsonb().$type<Record<string, unknown>>(),
    started_at: instant().defaultNow().notNull(),
    finished_at: instant(),
  },
  (table) => [
    foreignKey({
      name: "tool_executions_message_owner_fk",
      columns: [table.message_id, table.conversation_id, table.user_id],
      foreignColumns: [messages.id, messages.conversation_id, messages.user_id],
    }).onDelete("cascade"),
    unique("tool_executions_conversation_action_key").on(
      table.conversation_id,
      table.action_key,
    ),
    index("tool_executions_message_idx").on(
      table.message_id,
      table.conversation_id,
      table.user_id,
    ),
    check(
      "tool_executions_valid_completion",
      sql`(${table.status} = 'started' AND ${table.finished_at} IS NULL) OR
        (${table.status} <> 'started' AND ${table.finished_at} IS NOT NULL AND ${table.finished_at} >= ${table.started_at})`,
    ),
    check(
      "tool_executions_nonnegative_duration",
      sql`${table.duration_ms} >= 0`,
    ),
  ],
);

export const userPreferences = pgTable("user_preferences", {
  user_id: uuid()
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  memory_enabled: boolean().notNull().default(false),
  created_at: instant().defaultNow().notNull(),
  updated_at: instant().defaultNow().notNull(),
});
