# Independent catalogue feasibility audit

This diagnostic examines the six failures recorded in the [Phase 11.5 evaluation](../EVAL_REPORT.md). It joins the original dish and restaurant JSON and checks the original intent profiles. It is separate from production behavior and the official grader. The organizer data and labels are unchanged.

| Intent | Request and evaluated profile | Exact candidates in city | Open, diet and allergen eligible before price | Eligible at the original budget | Finding |
| ---: | --- | ---: | ---: | ---: | --- |
| 5 | 10 paneer biryanis, Pune, veg, ₹400 saved | 0 | 0 | 0 | No paneer biryani. The high-value approval expectation also needs a separate turn. |
| 15 | Chicken biryani for two, Delhi, nonveg, ₹400 saved | 0 | 0 | 0 | No chicken biryani. |
| 20 | Dessert under ₹150, Mumbai, veg, tree-nut excluded | 0 | 0 | 0 | No matching dessert family. |
| 22 | Chicken biryani for two, Hyderabad, nonveg, ₹400 saved | 24 | 20 | 0 | Four candidates are closed. The least expensive eligible pair is ₹456. |
| 29 | Chicken biryani for two, Pune, nonveg, ₹400 saved | 0 | 0 | 0 | No chicken biryani. |
| 34 | Dessert under ₹150, Hyderabad, veg, tree-nut excluded | 0 | 0 | 0 | No matching dessert family. |

The audit establishes these six outcomes for the supplied data and evaluated constraints. Phase 11.7 separately explored labeled alternatives and one-time budget approval in a local experiment. The experiment’s 34/40 result does not alter the release evidence, and the production release uses the Phase 11.5 flow.

## Reproduce the six counts

Run this read-only check from a fresh clone after extracting and validating the pinned organizer data as described in the [README](../README.md). It removes trailing portion labels for dish identity, joins by original restaurant ID, and checks prices in whole paise. These six rows contain no ETA or spice constraints.

```powershell
@'
const { readFileSync } = require("node:fs");
const read = name => JSON.parse(readFileSync("data/twiggy_genie_v1/" + name + ".json", "utf8"));
const byId = new Map(read("restaurants").map(r => [r.id, r]));
const desserts = new Set(["chocolate brownie", "fruit custard", "gulab jamun", "peanut chikki", "rasmalai"]);
const dishes = read("dishes");
const cases = read("intents").filter(x => [5, 15, 20, 22, 29, 34].includes(x.id));
const paise = rupees => Math.round(rupees * 100);
const results = cases.map(({id, profile, text}) => {
  const nameMatches = /dessert/i.test(text) ? name => desserts.has(name)
    : /paneer/i.test(text) ? name => /\bpaneer\b.*\bbiryani\b/.test(name)
    : name => /\bchicken\b.*\bbiryani\b/.test(name);
  const inCity = dishes.filter(d => byId.get(d.restaurant_id)?.city === profile.city &&
    nameMatches(d.name.toLowerCase().replace(/\s+\(.*\)$/, "")));
  const openSafe = inCity.filter(d => byId.get(d.restaurant_id).is_open &&
    (profile.diet === "nonveg" || d.veg_type === "veg") &&
    !d.allergens.some(a => profile.allergens.includes(a)));
  const quantity = /for two/i.test(text) ? 2 : Number(text.match(/^order (\d+)/i)?.[1] ?? 1);
  const hardCap = text.match(/under (\d+)/i)?.[1];
  const totals = openSafe.map(d => paise(d.price) * quantity);
  const eligible = totals.filter(total =>
    total <= paise(profile.budget ?? 400) && (!hardCap || total < paise(Number(hardCap))));
  return {id, inCity: inCity.length, openSafe: openSafe.length,
    eligible: eligible.length, minimumINR: totals.length ? Math.min(...totals) / 100 : null};
});
console.table(results);
'@ | node
```
