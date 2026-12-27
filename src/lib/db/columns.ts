import { timestamp } from "drizzle-orm/pg-core";

export function instant() {
  return timestamp({ withTimezone: true, mode: "date" });
}
