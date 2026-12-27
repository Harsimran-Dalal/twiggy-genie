import { sql } from "drizzle-orm";
import {
  check,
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

export const evaluationRunStatus = pgEnum("evaluation_run_status", [
  "running",
  "completed",
  "stopped",
  "failed",
]);
export const evaluationOutcome = pgEnum("evaluation_outcome", [
  "passed",
  "failed",
  "error",
  "skipped",
]);

export const evaluationRuns = pgTable(
  "evaluation_runs",
  {
    id: uuid().defaultRandom().primaryKey(),
    owner_user_id: uuid().references(() => users.id),
    dataset_version: text().notNull(),
    revision: text(),
    status: evaluationRunStatus().notNull().default("running"),
    started_at: instant().defaultNow().notNull(),
    finished_at: instant(),
  },
  (table) => [
    index("evaluation_runs_owner_recent_idx").on(
      table.owner_user_id,
      table.started_at.desc(),
    ),
    check(
      "evaluation_runs_valid_completion",
      sql`(${table.status} = 'running' AND ${table.finished_at} IS NULL) OR
        (${table.status} <> 'running' AND ${table.finished_at} IS NOT NULL AND ${table.finished_at} >= ${table.started_at})`,
    ),
  ],
);

export const evaluationResults = pgTable(
  "evaluation_results",
  {
    id: uuid().defaultRandom().primaryKey(),
    run_id: uuid()
      .notNull()
      .references(() => evaluationRuns.id, { onDelete: "cascade" }),
    subject_user_id: uuid().references(() => users.id),
    case_id: text().notNull(),
    attempt: integer().notNull().default(1),
    outcome: evaluationOutcome().notNull(),
    provider: text(),
    model: text(),
    elapsed_ms: integer(),
    mcp_calls: integer(),
    provider_calls: integer(),
    input_tokens: integer(),
    output_tokens: integer(),
    cached_input_tokens: integer(),
    evidence: jsonb().$type<Record<string, unknown>>(),
    created_at: instant().defaultNow().notNull(),
  },
  (table) => [
    unique("evaluation_results_run_case_attempt_key").on(
      table.run_id,
      table.case_id,
      table.attempt,
    ),
    index("evaluation_results_subject_idx").on(table.subject_user_id),
    check("evaluation_results_positive_attempt", sql`${table.attempt} > 0`),
    check(
      "evaluation_results_nonnegative_metrics",
      sql`0 <= ALL(ARRAY[${table.elapsed_ms}, ${table.mcp_calls}, ${table.provider_calls},
        ${table.input_tokens}, ${table.output_tokens}, ${table.cached_input_tokens}])`,
    ),
  ],
);
