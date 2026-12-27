ALTER TABLE "conversations" ADD COLUMN "genie_context" jsonb DEFAULT '{"state":"IDLE","constraints":{}}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "active_turn_id" uuid;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "active_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "genie_metrics" jsonb;