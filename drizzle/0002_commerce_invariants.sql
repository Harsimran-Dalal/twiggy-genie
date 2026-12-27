CREATE FUNCTION bump_cart_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.restaurant_id IS DISTINCT FROM OLD.restaurant_id THEN
    NEW.version := OLD.version + 1;
  END IF;
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER carts_version_before_update
BEFORE UPDATE ON carts FOR EACH ROW EXECUTE FUNCTION bump_cart_version();
--> statement-breakpoint
CREATE FUNCTION bump_cart_version_for_item() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.cart_id IS DISTINCT FROM OLD.cart_id THEN
      RAISE EXCEPTION 'A cart item cannot move between carts'
        USING ERRCODE = '23514', CONSTRAINT = 'cart_item_fixed_cart';
    END IF;
    IF (NEW.dish_id, NEW.restaurant_id, NEW.quantity)
      IS NOT DISTINCT FROM (OLD.dish_id, OLD.restaurant_id, OLD.quantity) THEN
      RETURN NEW;
    END IF;
    NEW.updated_at := clock_timestamp();
  END IF;

  IF TG_OP = 'DELETE' THEN
    UPDATE carts SET version = version + 1 WHERE id = OLD.cart_id;
    RETURN OLD;
  END IF;

  UPDATE carts SET version = version + 1 WHERE id = NEW.cart_id;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER cart_items_version_before_change
BEFORE INSERT OR UPDATE OR DELETE ON cart_items
FOR EACH ROW EXECUTE FUNCTION bump_cart_version_for_item();
--> statement-breakpoint
CREATE FUNCTION bump_profile_version() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.city, NEW.diet, NEW.allergens, NEW.budget_paise,
      NEW.address, NEW.latitude, NEW.longitude)
    IS DISTINCT FROM (OLD.city, OLD.diet, OLD.allergens, OLD.budget_paise,
      OLD.address, OLD.latitude, OLD.longitude) THEN
    NEW.version := OLD.version + 1;
  END IF;
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER user_profiles_version_before_update
BEFORE UPDATE ON user_profiles FOR EACH ROW EXECUTE FUNCTION bump_profile_version();
--> statement-breakpoint
CREATE FUNCTION preserve_preview_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.consumed_at IS NOT NULL OR NEW.invalidated_at IS NOT NULL
      OR NEW.second_approval_digest IS NOT NULL THEN
      RAISE EXCEPTION 'A new preview must be unconfirmed'
        USING ERRCODE = '23514', CONSTRAINT = 'order_preview_initial_state';
    END IF;
    RETURN NEW;
  END IF;
  IF (NEW.id, NEW.user_id, NEW.cart_id, NEW.restaurant_id, NEW.cart_version,
      NEW.profile_version, NEW.confirmation_digest, NEW.snapshot,
      NEW.subtotal_paise, NEW.fees_paise, NEW.total_paise, NEW.created_at, NEW.expires_at)
    IS DISTINCT FROM
      (OLD.id, OLD.user_id, OLD.cart_id, OLD.restaurant_id, OLD.cart_version,
      OLD.profile_version, OLD.confirmation_digest, OLD.snapshot,
      OLD.subtotal_paise, OLD.fees_paise, OLD.total_paise, OLD.created_at, OLD.expires_at) THEN
    RAISE EXCEPTION 'A preview snapshot cannot change'
      USING ERRCODE = '23514', CONSTRAINT = 'order_preview_snapshot_immutable';
  END IF;
  IF OLD.consumed_at IS NOT NULL AND NEW.consumed_at IS DISTINCT FROM OLD.consumed_at THEN
    RAISE EXCEPTION 'A consumed preview cannot be reset'
      USING ERRCODE = '23514', CONSTRAINT = 'order_preview_consumption_immutable';
  END IF;
  IF OLD.invalidated_at IS NOT NULL AND NEW.invalidated_at IS DISTINCT FROM OLD.invalidated_at THEN
    RAISE EXCEPTION 'An invalidated preview cannot be reset'
      USING ERRCODE = '23514', CONSTRAINT = 'order_preview_invalidation_immutable';
  END IF;
  IF OLD.consumed_at IS NULL AND NEW.consumed_at IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM carts
      JOIN user_profiles ON user_profiles.user_id = carts.user_id
      WHERE carts.id = NEW.cart_id AND carts.user_id = NEW.user_id
        AND carts.restaurant_id = NEW.restaurant_id AND carts.version = NEW.cart_version
        AND user_profiles.version = NEW.profile_version
    ) THEN
      RAISE EXCEPTION 'The preview no longer matches the current cart and profile'
        USING ERRCODE = '23514', CONSTRAINT = 'order_preview_current_versions';
    END IF;
    NEW.consumed_at := clock_timestamp();
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER order_previews_preserve_snapshot
BEFORE INSERT OR UPDATE ON order_previews FOR EACH ROW EXECUTE FUNCTION preserve_preview_snapshot();
--> statement-breakpoint
CREATE FUNCTION enforce_order_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'PLACED' OR NOT EXISTS (
      SELECT 1 FROM order_previews AS preview
      WHERE preview.id = NEW.preview_id AND preview.user_id = NEW.user_id
        AND preview.restaurant_id = NEW.restaurant_id AND preview.consumed_at IS NOT NULL
        AND preview.snapshot = NEW.snapshot AND preview.subtotal_paise = NEW.subtotal_paise
        AND preview.fees_paise = NEW.fees_paise AND preview.total_paise = NEW.total_paise
    ) THEN
      RAISE EXCEPTION 'An order must match its consumed preview'
        USING ERRCODE = '23514', CONSTRAINT = 'orders_match_consumed_preview';
    END IF;
  ELSIF (NEW.id, NEW.user_id, NEW.restaurant_id, NEW.preview_id, NEW.snapshot,
         NEW.subtotal_paise, NEW.fees_paise, NEW.total_paise, NEW.placed_at)
    IS DISTINCT FROM
        (OLD.id, OLD.user_id, OLD.restaurant_id, OLD.preview_id, OLD.snapshot,
         OLD.subtotal_paise, OLD.fees_paise, OLD.total_paise, OLD.placed_at) THEN
    RAISE EXCEPTION 'An order snapshot cannot change'
      USING ERRCODE = '23514', CONSTRAINT = 'order_snapshot_immutable';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER orders_enforce_snapshot
BEFORE INSERT OR UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION enforce_order_snapshot();
--> statement-breakpoint
CREATE FUNCTION enforce_order_item_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'An order item cannot change'
      USING ERRCODE = '23514', CONSTRAINT = 'order_item_immutable';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM orders AS placed
    CROSS JOIN LATERAL jsonb_array_elements(placed.snapshot -> 'lines') AS line
    WHERE placed.id = NEW.order_id AND line @> jsonb_build_object(
      'dish_id', NEW.dish_id,
      'name', NEW.dish_name,
      'quantity', NEW.quantity,
      'unit_price_paise', NEW.unit_price_paise,
      'line_total_paise', NEW.line_total_paise
    )
  ) THEN
    RAISE EXCEPTION 'An order item must match its snapshot'
      USING ERRCODE = '23514', CONSTRAINT = 'order_items_match_snapshot';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER order_items_enforce_snapshot
BEFORE INSERT OR UPDATE OR DELETE ON order_items
FOR EACH ROW EXECUTE FUNCTION enforce_order_item_snapshot();
