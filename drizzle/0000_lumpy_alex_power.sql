CREATE TYPE "public"."dish_diet_category" AS ENUM('veg', 'egg', 'nonveg');--> statement-breakpoint
CREATE TABLE "dishes" (
	"id" text PRIMARY KEY NOT NULL,
	"restaurant_id" text NOT NULL,
	"name" text NOT NULL,
	"veg_type" "dish_diet_category" NOT NULL,
	"jain_friendly" boolean NOT NULL,
	"spice_level" integer NOT NULL,
	"allergens" text[] NOT NULL,
	"price_paise" integer NOT NULL,
	"prep_minutes" integer NOT NULL,
	"rating" double precision NOT NULL,
	CONSTRAINT "dishes_spice_range" CHECK ("dishes"."spice_level" between 0 and 5),
	CONSTRAINT "dishes_rating_range" CHECK ("dishes"."rating" between 0 and 5),
	CONSTRAINT "dishes_positive_price" CHECK ("dishes"."price_paise" > 0),
	CONSTRAINT "dishes_positive_prep" CHECK ("dishes"."prep_minutes" > 0)
);
--> statement-breakpoint
CREATE TABLE "restaurants" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"city" text NOT NULL,
	"cuisine" text NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"rating" double precision NOT NULL,
	"open_hours" text NOT NULL,
	"is_open" boolean NOT NULL,
	"price_band" integer NOT NULL,
	CONSTRAINT "restaurants_lat_range" CHECK ("restaurants"."lat" between -90 and 90),
	CONSTRAINT "restaurants_lng_range" CHECK ("restaurants"."lng" between -180 and 180),
	CONSTRAINT "restaurants_rating_range" CHECK ("restaurants"."rating" between 0 and 5),
	CONSTRAINT "restaurants_price_band_range" CHECK ("restaurants"."price_band" between 1 and 4)
);
--> statement-breakpoint
ALTER TABLE "dishes" ADD CONSTRAINT "dishes_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dishes_restaurant_idx" ON "dishes" USING btree ("restaurant_id");--> statement-breakpoint
CREATE INDEX "restaurants_city_idx" ON "restaurants" USING btree ("city");