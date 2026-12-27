const quantities: Record<string, string> = {
  ek: "one",
  do: "two",
  teen: "three",
  char: "four",
  chaar: "four",
  paanch: "five",
  che: "six",
  saat: "seven",
  aath: "eight",
  nau: "nine",
  das: "ten",
};
const hindiActions: [RegExp, string][] = [
  [
    /^(?:haan|han|ha|\u0939\u093e\u0901|\u0939\u093e\u0902)[, ]+order (?:kar do|kardo|karo)[!.]?$/i,
    "yes, place the order",
  ],
  [/^(?:nahi|nahin)[, ]+cancel (?:kar do|kardo|karo)[!.]?$/i, "cancel it"],
  [
    /^(?:cancel (?:mat|nahi|nahin)(?: karo| karna)?|order (?:mat|nahi|nahin)(?: karo| karna)?|(?:nahi|nahin))(?:[.!])?$/i,
    "no",
  ],
  [/^(?:thoda )?kam (?:teekha|tikha|spicy)(?: chahiye)?[.!]?$/i, "less spicy"],
];
export function normalizeHinglish(message: string) {
  const value = message
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’]/g, "'")
    .trim();
  for (const [pattern, replacement] of hindiActions)
    if (pattern.test(value)) return replacement;
  const edit = /^(?:bhai[, ]+)?([a-z]+|\d+) (?:kar do|kardo|karo)[.!]?$/.exec(
    value,
  );
  if (edit && (Object.hasOwn(quantities, edit[1]) || /^\d+$/.test(edit[1])))
    return "make it " + (quantities[edit[1]] ?? edit[1]);
  return value
    .replace(/^no[, ]+cancel (?:it|that)[.!]?$/, "cancel it")
    .replace(
      /\b(?:anda|ande)\s+(?:bilkul\s+)?(?:nahi|nahin|mat)(?:\s+chahiye)?\b/g,
      "no egg",
    )
    .replace(/\bdoes(?:n't| not) contain\b/g, "without")
    .replace(
      /\b(?:within|in) (?:half an hour|half a hour)\b/g,
      "within 30 minutes",
    )
    .replace(/\bsomething hot and (vegetarian|veg)\b/g, "spicy $1 food")
    .replace(
      /\b(under|below|less than|up to|at most) (one|two|three|four|five|six|seven|eight|nine) hundred\b/g,
      (_, limit: string, units: string) =>
        limit +
        " " +
        ([
          "one",
          "two",
          "three",
          "four",
          "five",
          "six",
          "seven",
          "eight",
          "nine",
        ].indexOf(units) +
          1) +
        "00",
    )
    .replace(
      /\b(?:rs\.?\s*)?(\d+(?:,\d{3})*(?:\.\d+)?)\s*(?:rupees?|rupaye)?\s+ke andar\b/g,
      "under $1",
    )
    .replace(
      /\b(?:moongfali|mungfali|moongphali|mungphali|groundnuts?|\u092e\u0942\u0902\u0917\u092b\u0932\u0940)\s+(?:bilkul\s+)?(?:nahi|nahin|mat)(?:\s+(?:chahiye|dalna))?\b/g,
      "no peanut",
    )
    .replace(
      /\b(?:bina|without)\s+(?:moongfali|mungfali|moongphali|mungphali|groundnuts?)\b/g,
      "no peanut",
    )
    .replace(/\b(?:moongfali|mungfali|moongphali|mungphali)\b/g, "peanut")
    .replace(/\b(?:kam teekha|kam tikha)\b/g, "less spicy")
    .replace(/\b(?:teekha|tikha)\b/g, "spicy")
    .replace(/\bshakahari\b/g, "vegetarian");
}
export function requestsAlliumExclusion(text: string) {
  const ingredient =
    /\b(?:onions?|garlic|pya+a?z|piaz|pyaz|lehsun|lahsun|lasun)\b/;
  return (
    ingredient.test(text) &&
    (/\b(?:bina|without|no|avoid|allergic|nahi|nahin|mat)\b/.test(text) ||
      /-free\b/.test(text))
  );
}
