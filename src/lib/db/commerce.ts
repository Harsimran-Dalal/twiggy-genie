import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { dishes, restaurants } from "./catalogue";
import { instant } from "./columns";
import { users } from "./identity";
import type { Restrictions } from "@/lib/guardrails/commerce";

export type OrderSnapshot = {
  version: 1;
  city: string;
  address: string;
  latitude: number;
  longitude: number;
  restaurant_name: string;
  eta_minutes: number;
  lines: {
    dish_id: string;
    name: string;
    quantity: number;
    unit_price_paise: number;
    line_total_paise: number;
  }[];
};

export const orderStatus = pgEnum("order_status", [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);

export const carts = pgTable(
  "carts",
  {
    id: uuid().defaultRandom().primaryKey(),
    user_id: uuid()
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "cascade" }),
    restaurant_id: text().references(() => restaurants.id),
    restrictions: jsonb().$type<Restrictions>().notNull().default({
      diet: "nonveg",
      excludedAllergens: [],
      hardBudget: null,
    }),
    version: integer().notNull().default(1),
    created_at: instant().defaultNow().notNull(),
    updated_at: instant().defaultNow().notNull(),
  },
  (table) => [
    unique("carts_id_owner_key").on(table.id, table.user_id),
    unique("carts_id_restaurant_key").on(table.id, table.restaurant_id),
    index("carts_restaurant_idx").on(table.restaurant_id),
    check("carts_positive_version", sql`${table.version} > 0`),
  ],
);

export const cartItems = pgTable(
  "cart_items",
  {
    cart_id: uuid().notNull(),
    dish_id: text().notNull(),
    restaurant_id: text().notNull(),
    quantity: integer().notNull(),
    created_at: instant().defaultNow().notNull(),
    updated_at: instant().defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.cart_id, table.dish_id] }),
    foreignKey({
      name: "cart_items_cart_restaurant_fk",
      columns: [table.cart_id, table.restaurant_id],
      foreignColumns: [carts.id, carts.restaurant_id],
    }).onDelete("cascade"),
    foreignKey({
      name: "cart_items_dish_restaurant_fk",
      columns: [table.dish_id, table.restaurant_id],
      foreignColumns: [dishes.id, dishes.restaurant_id],
    }),
    index("cart_items_dish_idx").on(table.dish_id, table.restaurant_id),
    check("cart_items_positive_quantity", sql`${table.quantity} > 0`),
  ],
);

export const orderPreviews = pgTable(
  "order_previews",
  {
    id: uuid().defaultRandom().primaryKey(),
    user_id: uuid().notNull(),
    cart_id: uuid().notNull(),
    restaurant_id: text()
      .notNull()
      .references(() => restaurants.id),
    cart_version: integer().notNull(),
    profile_version: integer().notNull(),
    confirmation_digest: text().notNull().unique(),
    second_approval_digest: text().unique(),
    second_approval_expires_at: instant(),
    subtotal_paise: integer().notNull(),
    fees_paise: integer().notNull().default(0),
    total_paise: integer().notNull(),
    snapshot: jsonb().$type<OrderSnapshot>().notNull(),
    created_at: instant().defaultNow().notNull(),
    expires_at: instant().notNull(),
    invalidated_at: instant(),
    consumed_at: instant(),
  },
  (table) => [
    foreignKey({
      name: "order_previews_cart_owner_fk",
      columns: [table.cart_id, table.user_id],
      foreignColumns: [carts.id, carts.user_id],
    }),
    unique("order_previews_id_owner_restaurant_key").on(
      table.id,
      table.user_id,
      table.restaurant_id,
    ),
    index("order_previews_cart_idx").on(table.cart_id, table.user_id),
    index("order_previews_user_recent_idx").on(
      table.user_id,
      table.created_at.desc(),
    ),
    index("order_previews_restaurant_idx").on(table.restaurant_id),
    index("order_previews_expires_idx").on(table.expires_at),
    check(
      "order_previews_positive_versions",
      sql`${table.cart_version} > 0 AND ${table.profile_version} > 0`,
    ),
    check(
      "order_previews_expiry_after_creation",
      sql`${table.expires_at} > ${table.created_at}`,
    ),
    check(
      "order_previews_valid_second_approval",
      sql`(${table.second_approval_digest} IS NULL AND ${table.second_approval_expires_at} IS NULL) OR
        (${table.second_approval_digest} IS NOT NULL AND ${table.second_approval_expires_at} IS NOT NULL
          AND ${table.total_paise} > 200000 AND ${table.second_approval_expires_at} <= ${table.expires_at}
          AND ${table.second_approval_expires_at} > ${table.created_at})`,
    ),
    check(
      "order_previews_valid_consumption",
      sql`${table.consumed_at} IS NULL OR
        (${table.invalidated_at} IS NULL AND ${table.consumed_at} >= ${table.created_at} AND ${table.consumed_at} < ${table.expires_at}
          AND (${table.total_paise} <= 200000 OR
            (${table.second_approval_digest} IS NOT NULL AND ${table.consumed_at} < ${table.second_approval_expires_at})))`,
    ),
    check(
      "order_previews_balanced_total",
      sql`${table.subtotal_paise} > 0 AND ${table.fees_paise} >= 0
        AND ${table.total_paise} = ${table.subtotal_paise}::bigint + ${table.fees_paise}`,
    ),
  ],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid().defaultRandom().primaryKey(),
    user_id: uuid().notNull(),
    restaurant_id: text().notNull(),
    preview_id: uuid().notNull().unique(),
    status: orderStatus().notNull().default("PLACED"),
    subtotal_paise: integer().notNull(),
    fees_paise: integer().notNull().default(0),
    total_paise: integer().notNull(),
    snapshot: jsonb().$type<OrderSnapshot>().notNull(),
    placed_at: instant().defaultNow().notNull(),
    updated_at: instant().defaultNow().notNull(),
  },
  (table) => [
    foreignKey({
      name: "orders_preview_owner_restaurant_fk",
      columns: [table.preview_id, table.user_id, table.restaurant_id],
      foreignColumns: [
        orderPreviews.id,
        orderPreviews.user_id,
        orderPreviews.restaurant_id,
      ],
    }),
    unique("orders_id_owner_key").on(table.id, table.user_id),
    unique("orders_id_restaurant_key").on(table.id, table.restaurant_id),
    index("orders_user_recent_idx").on(table.user_id, table.placed_at.desc()),
    index("orders_restaurant_idx").on(table.restaurant_id),
    check(
      "orders_balanced_total",
      sql`${table.subtotal_paise} > 0 AND ${table.fees_paise} >= 0
        AND ${table.total_paise} = ${table.subtotal_paise}::bigint + ${table.fees_paise}`,
    ),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    order_id: uuid().notNull(),
    dish_id: text().notNull(),
    restaurant_id: text().notNull(),
    dish_name: text().notNull(),
    quantity: integer().notNull(),
    unit_price_paise: integer().notNull(),
    line_total_paise: integer().notNull(),
    created_at: instant().defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.order_id, table.dish_id] }),
    foreignKey({
      name: "order_items_order_restaurant_fk",
      columns: [table.order_id, table.restaurant_id],
      foreignColumns: [orders.id, orders.restaurant_id],
    }),
    foreignKey({
      name: "order_items_dish_restaurant_fk",
      columns: [table.dish_id, table.restaurant_id],
      foreignColumns: [dishes.id, dishes.restaurant_id],
    }),
    index("order_items_dish_idx").on(table.dish_id, table.restaurant_id),
    check(
      "order_items_balanced_total",
      sql`${table.quantity} > 0 AND ${table.unit_price_paise} > 0
        AND ${table.line_total_paise} = ${table.quantity}::bigint * ${table.unit_price_paise}`,
    ),
  ],
);

export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    order_id: uuid().notNull(),
    user_id: uuid().notNull(),
    status: orderStatus().notNull(),
    occurred_at: instant().defaultNow().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.order_id, table.status] }),
    foreignKey({
      name: "order_status_history_order_owner_fk",
      columns: [table.order_id, table.user_id],
      foreignColumns: [orders.id, orders.user_id],
    }),
    index("order_status_history_timeline_idx").on(
      table.order_id,
      table.occurred_at,
    ),
  ],
);
