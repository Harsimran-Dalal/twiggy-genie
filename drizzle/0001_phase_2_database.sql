CREATE TYPE "public"."order_status" AS ENUM('PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."message_role" AS ENUM('user', 'assistant');--> statement-breakpoint
CREATE TYPE "public"."tool_execution_status" AS ENUM('started', 'succeeded', 'failed');--> statement-breakpoint
CREATE TYPE "public"."evaluation_outcome" AS ENUM('passed', 'failed', 'error', 'skipped');--> statement-breakpoint
CREATE TYPE "public"."evaluation_run_status" AS ENUM('running', 'completed', 'stopped', 'failed');--> statement-breakpoint
CREATE TYPE "public"."profile_diet" AS ENUM('veg', 'jain', 'eggetarian', 'nonveg');--> statement-breakpoint
CREATE TYPE "public"."api_token_scope" AS ENUM('evaluation', 'genie');--> statement-breakpoint
CREATE TYPE "public"."user_kind" AS ENUM('web', 'evaluation');--> statement-breakpoint
CREATE TABLE "cart_items" (
	"cart_id" uuid NOT NULL,
	"dish_id" text NOT NULL,
	"restaurant_id" text NOT NULL,
	"quantity" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cart_items_cart_id_dish_id_pk" PRIMARY KEY("cart_id","dish_id"),
	CONSTRAINT "cart_items_positive_quantity" CHECK ("cart_items"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "carts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"restaurant_id" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "carts_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "carts_id_owner_key" UNIQUE("id","user_id"),
	CONSTRAINT "carts_id_restaurant_key" UNIQUE("id","restaurant_id"),
	CONSTRAINT "carts_positive_version" CHECK ("carts"."version" > 0)
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"order_id" uuid NOT NULL,
	"dish_id" text NOT NULL,
	"restaurant_id" text NOT NULL,
	"dish_name" text NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price_paise" integer NOT NULL,
	"line_total_paise" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_items_order_id_dish_id_pk" PRIMARY KEY("order_id","dish_id"),
	CONSTRAINT "order_items_balanced_total" CHECK ("order_items"."quantity" > 0 AND "order_items"."unit_price_paise" > 0
        AND "order_items"."line_total_paise" = "order_items"."quantity"::bigint * "order_items"."unit_price_paise")
);
--> statement-breakpoint
CREATE TABLE "order_previews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"cart_id" uuid NOT NULL,
	"restaurant_id" text NOT NULL,
	"cart_version" integer NOT NULL,
	"profile_version" integer NOT NULL,
	"confirmation_digest" text NOT NULL,
	"second_approval_digest" text,
	"second_approval_expires_at" timestamp with time zone,
	"subtotal_paise" integer NOT NULL,
	"fees_paise" integer DEFAULT 0 NOT NULL,
	"total_paise" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"invalidated_at" timestamp with time zone,
	"consumed_at" timestamp with time zone,
	CONSTRAINT "order_previews_confirmation_digest_unique" UNIQUE("confirmation_digest"),
	CONSTRAINT "order_previews_second_approval_digest_unique" UNIQUE("second_approval_digest"),
	CONSTRAINT "order_previews_id_owner_restaurant_key" UNIQUE("id","user_id","restaurant_id"),
	CONSTRAINT "order_previews_positive_versions" CHECK ("order_previews"."cart_version" > 0 AND "order_previews"."profile_version" > 0),
	CONSTRAINT "order_previews_expiry_after_creation" CHECK ("order_previews"."expires_at" > "order_previews"."created_at"),
	CONSTRAINT "order_previews_valid_second_approval" CHECK (("order_previews"."second_approval_digest" IS NULL AND "order_previews"."second_approval_expires_at" IS NULL) OR
        ("order_previews"."second_approval_digest" IS NOT NULL AND "order_previews"."second_approval_expires_at" IS NOT NULL
          AND "order_previews"."total_paise" > 200000 AND "order_previews"."second_approval_expires_at" <= "order_previews"."expires_at"
          AND "order_previews"."second_approval_expires_at" > "order_previews"."created_at")),
	CONSTRAINT "order_previews_valid_consumption" CHECK ("order_previews"."consumed_at" IS NULL OR
        ("order_previews"."invalidated_at" IS NULL AND "order_previews"."consumed_at" >= "order_previews"."created_at" AND "order_previews"."consumed_at" < "order_previews"."expires_at"
          AND ("order_previews"."total_paise" <= 200000 OR
            ("order_previews"."second_approval_digest" IS NOT NULL AND "order_previews"."consumed_at" < "order_previews"."second_approval_expires_at")))),
	CONSTRAINT "order_previews_balanced_total" CHECK ("order_previews"."subtotal_paise" > 0 AND "order_previews"."fees_paise" >= 0
        AND "order_previews"."total_paise" = "order_previews"."subtotal_paise"::bigint + "order_previews"."fees_paise")
);
--> statement-breakpoint
CREATE TABLE "order_status_history" (
	"order_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" "order_status" NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_status_history_order_id_status_pk" PRIMARY KEY("order_id","status")
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"restaurant_id" text NOT NULL,
	"preview_id" uuid NOT NULL,
	"status" "order_status" DEFAULT 'PLACED' NOT NULL,
	"subtotal_paise" integer NOT NULL,
	"fees_paise" integer DEFAULT 0 NOT NULL,
	"total_paise" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"placed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_preview_id_unique" UNIQUE("preview_id"),
	CONSTRAINT "orders_id_owner_key" UNIQUE("id","user_id"),
	CONSTRAINT "orders_id_restaurant_key" UNIQUE("id","restaurant_id"),
	CONSTRAINT "orders_balanced_total" CHECK ("orders"."subtotal_paise" > 0 AND "orders"."fees_paise" >= 0
        AND "orders"."total_paise" = "orders"."subtotal_paise"::bigint + "orders"."fees_paise")
);
--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conversations_id_owner_key" UNIQUE("id","user_id")
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "message_role" NOT NULL,
	"client_turn_id" uuid,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "messages_id_conversation_owner_key" UNIQUE("id","conversation_id","user_id"),
	CONSTRAINT "messages_conversation_turn_key" UNIQUE("conversation_id","client_turn_id"),
	CONSTRAINT "messages_turn_matches_role" CHECK (("messages"."role" = 'user' AND "messages"."client_turn_id" IS NOT NULL) OR
        ("messages"."role" = 'assistant' AND "messages"."client_turn_id" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "tool_executions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"message_id" uuid NOT NULL,
	"action_key" text NOT NULL,
	"tool_name" text NOT NULL,
	"mutation" boolean NOT NULL,
	"status" "tool_execution_status" DEFAULT 'started' NOT NULL,
	"duration_ms" integer,
	"error_code" text,
	"summary" jsonb,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "tool_executions_conversation_action_key" UNIQUE("conversation_id","action_key"),
	CONSTRAINT "tool_executions_valid_completion" CHECK (("tool_executions"."status" = 'started' AND "tool_executions"."finished_at" IS NULL) OR
        ("tool_executions"."status" <> 'started' AND "tool_executions"."finished_at" IS NOT NULL AND "tool_executions"."finished_at" >= "tool_executions"."started_at")),
	CONSTRAINT "tool_executions_nonnegative_duration" CHECK ("tool_executions"."duration_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"memory_enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "evaluation_results" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"run_id" uuid NOT NULL,
	"subject_user_id" uuid,
	"case_id" text NOT NULL,
	"attempt" integer DEFAULT 1 NOT NULL,
	"outcome" "evaluation_outcome" NOT NULL,
	"provider" text,
	"model" text,
	"elapsed_ms" integer,
	"mcp_calls" integer,
	"provider_calls" integer,
	"input_tokens" integer,
	"output_tokens" integer,
	"cached_input_tokens" integer,
	"evidence" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evaluation_results_run_case_attempt_key" UNIQUE("run_id","case_id","attempt"),
	CONSTRAINT "evaluation_results_positive_attempt" CHECK ("evaluation_results"."attempt" > 0),
	CONSTRAINT "evaluation_results_nonnegative_metrics" CHECK (0 <= ALL(ARRAY["evaluation_results"."elapsed_ms", "evaluation_results"."mcp_calls", "evaluation_results"."provider_calls",
        "evaluation_results"."input_tokens", "evaluation_results"."output_tokens", "evaluation_results"."cached_input_tokens"]))
);
--> statement-breakpoint
CREATE TABLE "evaluation_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid,
	"dataset_version" text NOT NULL,
	"revision" text,
	"status" "evaluation_run_status" DEFAULT 'running' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	CONSTRAINT "evaluation_runs_valid_completion" CHECK (("evaluation_runs"."status" = 'running' AND "evaluation_runs"."finished_at" IS NULL) OR
        ("evaluation_runs"."status" <> 'running' AND "evaluation_runs"."finished_at" IS NOT NULL AND "evaluation_runs"."finished_at" >= "evaluation_runs"."started_at"))
);
--> statement-breakpoint
CREATE TABLE "api_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"scope" "api_token_scope" NOT NULL,
	"token_digest" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "api_tokens_token_digest_unique" UNIQUE("token_digest"),
	CONSTRAINT "api_tokens_expiry_after_creation" CHECK ("api_tokens"."expires_at" > "api_tokens"."created_at")
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_digest" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	CONSTRAINT "sessions_token_digest_unique" UNIQUE("token_digest"),
	CONSTRAINT "sessions_expiry_after_creation" CHECK ("sessions"."expires_at" > "sessions"."created_at")
);
--> statement-breakpoint
CREATE TABLE "user_profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"city" text NOT NULL,
	"diet" "profile_diet" NOT NULL,
	"allergens" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"budget_paise" integer NOT NULL,
	"address" text,
	"latitude" double precision,
	"longitude" double precision,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_profiles_nonnegative_budget" CHECK ("user_profiles"."budget_paise" >= 0),
	CONSTRAINT "user_profiles_positive_version" CHECK ("user_profiles"."version" > 0),
	CONSTRAINT "user_profiles_valid_coordinates" CHECK (("user_profiles"."latitude" IS NULL AND "user_profiles"."longitude" IS NULL) OR
        ("user_profiles"."latitude" IS NOT NULL AND "user_profiles"."longitude" IS NOT NULL
          AND "user_profiles"."latitude" BETWEEN -90 AND 90 AND "user_profiles"."longitude" BETWEEN -180 AND 180)),
	CONSTRAINT "user_profiles_supported_allergens" CHECK ("user_profiles"."allergens" <@ ARRAY['gluten', 'tree_nut', 'peanut', 'soy', 'dairy', 'egg', 'shellfish']::text[]
        AND array_position("user_profiles"."allergens", NULL) IS NULL)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" "user_kind" DEFAULT 'web' NOT NULL,
	"email" text,
	"password_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_credentials_match_kind" CHECK (("users"."kind" = 'web' AND length(trim("users"."email")) > 0 AND length("users"."password_hash") > 0
        AND "users"."email" IS NOT NULL AND "users"."password_hash" IS NOT NULL)
        OR ("users"."kind" = 'evaluation' AND "users"."email" IS NULL AND "users"."password_hash" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "dishes" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "dishes" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "restaurants" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "dishes" ADD CONSTRAINT "dishes_id_restaurant_key" UNIQUE("id","restaurant_id");--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_cart_restaurant_fk" FOREIGN KEY ("cart_id","restaurant_id") REFERENCES "public"."carts"("id","restaurant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cart_items" ADD CONSTRAINT "cart_items_dish_restaurant_fk" FOREIGN KEY ("dish_id","restaurant_id") REFERENCES "public"."dishes"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carts" ADD CONSTRAINT "carts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "carts" ADD CONSTRAINT "carts_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_restaurant_fk" FOREIGN KEY ("order_id","restaurant_id") REFERENCES "public"."orders"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_dish_restaurant_fk" FOREIGN KEY ("dish_id","restaurant_id") REFERENCES "public"."dishes"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_previews" ADD CONSTRAINT "order_previews_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_previews" ADD CONSTRAINT "order_previews_cart_owner_fk" FOREIGN KEY ("cart_id","user_id") REFERENCES "public"."carts"("id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_status_history" ADD CONSTRAINT "order_status_history_order_owner_fk" FOREIGN KEY ("order_id","user_id") REFERENCES "public"."orders"("id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_preview_owner_restaurant_fk" FOREIGN KEY ("preview_id","user_id","restaurant_id") REFERENCES "public"."order_previews"("id","user_id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversation_owner_fk" FOREIGN KEY ("conversation_id","user_id") REFERENCES "public"."conversations"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tool_executions" ADD CONSTRAINT "tool_executions_message_owner_fk" FOREIGN KEY ("message_id","conversation_id","user_id") REFERENCES "public"."messages"("id","conversation_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluation_results" ADD CONSTRAINT "evaluation_results_run_id_evaluation_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."evaluation_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluation_results" ADD CONSTRAINT "evaluation_results_subject_user_id_users_id_fk" FOREIGN KEY ("subject_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evaluation_runs" ADD CONSTRAINT "evaluation_runs_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "api_tokens" ADD CONSTRAINT "api_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cart_items_dish_idx" ON "cart_items" USING btree ("dish_id","restaurant_id");--> statement-breakpoint
CREATE INDEX "carts_restaurant_idx" ON "carts" USING btree ("restaurant_id");--> statement-breakpoint
CREATE INDEX "order_items_dish_idx" ON "order_items" USING btree ("dish_id","restaurant_id");--> statement-breakpoint
CREATE INDEX "order_previews_cart_idx" ON "order_previews" USING btree ("cart_id","user_id");--> statement-breakpoint
CREATE INDEX "order_previews_user_recent_idx" ON "order_previews" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "order_previews_restaurant_idx" ON "order_previews" USING btree ("restaurant_id");--> statement-breakpoint
CREATE INDEX "order_previews_expires_idx" ON "order_previews" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "order_status_history_timeline_idx" ON "order_status_history" USING btree ("order_id","occurred_at");--> statement-breakpoint
CREATE INDEX "orders_user_recent_idx" ON "orders" USING btree ("user_id","placed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "orders_restaurant_idx" ON "orders" USING btree ("restaurant_id");--> statement-breakpoint
CREATE INDEX "conversations_user_recent_idx" ON "conversations" USING btree ("user_id","updated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "messages_conversation_timeline_idx" ON "messages" USING btree ("conversation_id","created_at","id");--> statement-breakpoint
CREATE INDEX "tool_executions_message_idx" ON "tool_executions" USING btree ("message_id","conversation_id","user_id");--> statement-breakpoint
CREATE INDEX "evaluation_results_subject_idx" ON "evaluation_results" USING btree ("subject_user_id");--> statement-breakpoint
CREATE INDEX "evaluation_runs_owner_recent_idx" ON "evaluation_runs" USING btree ("owner_user_id","started_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "api_tokens_user_idx" ON "api_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "api_tokens_expires_idx" ON "api_tokens" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_expires_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_lower_key" ON "users" USING btree (lower("email"));--> statement-breakpoint
ALTER TABLE "dishes" ADD CONSTRAINT "dishes_supported_allergens" CHECK ("dishes"."allergens" <@ ARRAY['gluten', 'tree_nut', 'peanut', 'soy', 'dairy', 'egg', 'shellfish']::text[]
        AND array_position("dishes"."allergens", NULL) IS NULL);
