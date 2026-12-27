import { normalizeHinglish } from "./hinglish";
import { z } from "zod";
import { dishId, maximumQuantity } from "@/lib/validators/commerce";
import { catalogueAllergens } from "@/lib/validators/catalogue";
import {
  canonicalAllergens,
  normalizeAllergen,
  rupees,
} from "@/lib/validators/food";
import type { Constraints } from "@/types/genie";

const reference = z.object({ dish_id: dishId });
export const recommendationAction = z.discriminatedUnion("kind", [
  reference
    .extend({
      kind: z.literal("add"),
      quantity: z.int().min(1).max(maximumQuantity),
    })
    .strict(),
  reference.extend({ kind: z.enum(["similar", "cheaper", "milder"]) }).strict(),
  reference.extend({ kind: z.literal("ask") }).strict(),
]);
export type RecommendationAction = z.output<typeof recommendationAction>;
export const chatInput = z.strictObject({
  conversation_id: z.uuid(),
  turn_id: z.uuid(),
  message: z.string().trim().min(1).max(1600),
  approval_id: z.uuid().optional(),
  source: z.enum(["keyboard", "voice", "button"]).optional(),
  action: recommendationAction.optional(),
});
export type ChatInput = z.output<typeof chatInput>;

export function affirmative(message: string) {
  return /^(?:yes|haan|ha+|confirm)(?:[,!]?\s+(?:please|place (?:the|my) order|confirm (?:the|my) order|go ahead|confirm the higher total))?[.!]?$/i.test(
    normalizeHinglish(message),
  );
}

export function constraintsFor(message: string, previous: Constraints) {
  const text = normalizeHinglish(message);
  const next = { ...previous };
  if (/\bjain\b/.test(text)) next.diet = "jain";
  else if (
    /\b(?:no|without|avoid)\s+(?:meat|non[ -]?veg(?:etarian)?)\b/.test(text)
  )
    next.diet = "veg";
  else if (/\b(?:non[ -]?veg(?:etarian)?)\b/.test(text)) next.diet = "nonveg";
  else if (/\b(?:eggetarian|eggeterian)\b/.test(text)) next.diet = "eggetarian";
  else if (/\b(?:veg(?:etarian)?|shakahari)\b/.test(text)) next.diet = "veg";
  const budget =
    /\b(under|below|less than|at most|up to|within|maximum|max|budget(?: of| is)?)\s*(?:₹\s*|inr\s*|rs\.?\s*)?(\d+(?:,\d+)*(?:\.\d+)?)(?!\d|[.,]\d)/gi;
  for (const match of text.matchAll(budget)) {
    if (
      /^\s*(?:min(?:ute)?s?|hours?|km)(?:\b|$)/.test(
        text.slice(match.index + match[0].length),
      )
    )
      continue;
    const amount = rupees.safeParse(Number(match[2].replaceAll(",", "")));
    if (!amount.success)
      return {
        next,
        clarification: "What maximum amount in rupees should I use?",
      };
    next.budget = {
      amount: amount.data,
      comparison: /under|below|less than/.test(match[1]) ? "under" : "at_most",
    };
  }
  const eta =
    /\b(?:within|under|in|up to|at most)\s*(\d+)\s*(minutes?|mins?|hours?)\b/.exec(
      text,
    );
  if (eta) {
    const limit = Number(eta[1]) * (eta[2].startsWith("hour") ? 60 : 1);
    if (limit > 1440)
      return {
        next,
        clarification: "How many minutes can you wait for delivery?",
      };
    next.max_delivery_eta = limit;
  }
  if (/\b(?:less|not|mildly)\s+spicy\b|\bmild\b/.test(text)) {
    delete next.min_spice_level;
    next.max_spice_level = 2;
  } else if (/\bspicy\b/.test(text)) {
    delete next.max_spice_level;
    next.min_spice_level = 4;
  }

  const known = new Set<string>(catalogueAllergens);
  const exclusions = new Set(previous.excluded_allergens);
  const groups = [
    ...text.matchAll(
      /\b(?:no|without|avoid|allergic to|allergy to)\s+([a-z_ ,\-]+?)(?=[.!?;]|,\s*(?:under|within|delivered|vegetarian|jain|i\s+(?:am|prefer|eat)|i'm)\b|\s+and\s+(?:delivered|under|within|vegetarian|jain)\b|\s+(?:under|within|delivered)\b|$)/g,
    ),
  ];
  let unknown = false;
  for (const group of groups) {
    for (const item of group[1].split(/,|\band\b|\bor\b/)) {
      const cleaned = item.trim().replace(/\s+please$/, "");
      if (/^nuts?$/.test(cleaned)) {
        exclusions.add("peanut");
        exclusions.add("tree_nut");
        continue;
      }
      const value = normalizeAllergen(cleaned);
      if (known.has(value)) exclusions.add(value);
      else if (
        value &&
        !/^(?:meat|non_?veg(?:etarian)?|spice|order|thanks|please)$/.test(value)
      )
        unknown = true;
    }
  }
  for (const match of text.matchAll(/\b([a-z_]+)[- ]free\b/g)) {
    const value = normalizeAllergen(match[1]);
    if (known.has(value)) exclusions.add(value);
    else unknown = true;
  }
  if (exclusions.size)
    next.excluded_allergens = canonicalAllergens([...exclusions]);
  if (unknown || (/\ballerg(?:y|ies|ic)\b/.test(text) && !groups.length)) {
    return {
      next,
      clarification:
        "Which allergen should I exclude: peanut, tree nut, dairy, gluten, soy, shellfish, or egg?",
    };
  }
  return { next };
}

const quantityWords: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};
export function requestedQuantity(word?: string) {
  if (!word) return undefined;
  const value = Object.hasOwn(quantityWords, word)
    ? quantityWords[word]
    : Number(word);
  return Number.isSafeInteger(value) ? value : undefined;
}
