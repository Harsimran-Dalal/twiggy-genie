CREATE TABLE "auth_rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"hits" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "auth_rate_limits_positive_hits" CHECK ("auth_rate_limits"."hits" > 0)
);
--> statement-breakpoint
ALTER TABLE "user_profiles" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD COLUMN "preferred_cuisines" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
CREATE INDEX "auth_rate_limits_expiry_idx" ON "auth_rate_limits" USING btree ("expires_at");