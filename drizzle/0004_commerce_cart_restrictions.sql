ALTER TABLE "carts" ADD COLUMN "restrictions" jsonb DEFAULT '{"diet":"nonveg","excludedAllergens":[],"hardBudget":null}'::jsonb NOT NULL;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION bump_cart_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.restaurant_id IS DISTINCT FROM OLD.restaurant_id
     OR NEW.restrictions IS DISTINCT FROM OLD.restrictions THEN
    NEW.version := OLD.version + 1;
  END IF;
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$$;
