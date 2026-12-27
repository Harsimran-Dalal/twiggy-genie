import { exactCuisine, foodText } from "@/lib/catalogue/food-taxonomy";
import { maximumQuantity } from "@/lib/validators/commerce";
import { catalogueCities } from "@/lib/validators/catalogue";
import { requestedQuantity } from "./intent";

export type DiscoveryIntent = {
  dish?: string;
  cuisine?: string;
  meal?: "breakfast" | "lunch" | "snack" | "dinner";
  quantity?: number;
  light: boolean;
};

const location = new RegExp(
  "\\b(?:in|near|around|deliver(?:y)? to) (" +
    catalogueCities.join("|") +
    ")\\b",
  "i",
);
export function requestedCity(text: string) {
  const city = location.exec(text)?.[1].toLowerCase();
  return catalogueCities.find((name) => name.toLowerCase() === city);
}

const count = String.raw`(?:\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten)`;

export function discoveryIntent(
  text: string,
): DiscoveryIntent | "invalid_quantity" | undefined {
  const request = text
    .replace(location, "")
    .trim()
    .replace(/[?!.,]+$/, "")
    .replace(
      /^(?:please )?(?:(?:could|can|would) you )?(?:(?:find|show|suggest|recommend|get) (?:me )?|order |i (?:want|need) |do you have (?:any)?\s*)/,
      "",
    )
    .replace(/^(?:a|an|some|any)\s+/, "");
  const leading = new RegExp("^(" + count + ") (.+)$").exec(request);
  const group = new RegExp(
    "^(.*?) for (" +
      count +
      ")(?: (?:people|persons|guests|of us))?(?:[ ,]|$)(.*)$",
  ).exec(request);
  if (leading || group) {
    const quantity = requestedQuantity(leading?.[1] ?? group?.[2]);
    if (quantity === undefined || quantity < 1 || quantity > maximumQuantity)
      return "invalid_quantity";
    const candidate = (leading?.[2] ?? group?.[1] ?? "")
      .replace(
        /\s+for (?:the )?(?:office|team|group|party)\b.*$|\s+(?:under|below|at most|up to|within|without|with no|no)\b.*$/,
        "",
      )
      .trim();
    if (/^(?:add|remove|make|change|cancel|swap|replace)\b/.test(candidate))
      return;
    const generic = /^(?:food|dinner|lunch|breakfast|snacks?|meals?)$/.test(
      candidate,
    );
    if (
      !generic &&
      (!/^[\p{L}][\p{L}\s-]{1,60}$/u.test(candidate) ||
        candidate.split(/\s+/).length > 5)
    )
      return;
    const cuisine = exactCuisine(candidate);
    return {
      quantity,
      light: false,
      ...(generic ? {} : cuisine ? { cuisine } : { dish: foodText(candidate) }),
    };
  }

  const head = request.replace(
    /\s+(?:under|below|at most|up to|within|without|with no|no|that arrives|delivered)\b.*$/,
    "",
  );
  if (/^(?:something )?(?:sweet|desserts?)$/.test(head))
    return { dish: "dessert", light: false };

  const meal =
    /^(?:(?:light|hot|spicy|mild|jain|jain-friendly|veg|vegetarian|eggetarian|nonveg)\s+)*(breakfast|lunch|snack|dinner|food|meals?)$/.exec(
      head,
    )?.[1];
  if (!meal) return;
  const time =
    meal === "breakfast" ||
    meal === "lunch" ||
    meal === "snack" ||
    meal === "dinner"
      ? meal
      : undefined;
  return { meal: time, light: /\blight\b/.test(head) };
}
