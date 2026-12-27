import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { loadDataset } from "./fixtures/dataset";
import { pricing, summarize } from "./metrics";
import type { Checkpoint } from "./run";

const data = loadDataset();
function checkpoint(name: string) {
  if (!/^[a-z0-9-]+$/.test(name)) throw Error("Invalid run name");
  const path = "evals/results/" + name + ".json";
  if (!existsSync(path)) return undefined;
  const value = JSON.parse(readFileSync(path, "utf8")) as Omit<
    Checkpoint,
    "version"
  > & { version: number };
  if (
    value.version !== (name.startsWith("before-") ? 1 : 2) ||
    value.digest !== data.digest ||
    value.run !== name
  )
    throw Error("Checkpoint does not match the organizer dataset");
  return value;
}
type Suite = {
  passed: number;
  failed: number;
  skipped: number;
  cases: { name: string; status: string }[];
};
function suite(name: string): Suite | null {
  const file = "evals/results/" + name + ".json";
  return existsSync(file)
    ? (JSON.parse(readFileSync(file, "utf8")) as Suite)
    : null;
}
const name = process.argv[2] ?? "official";
const selected = checkpoint(name);
if (!selected)
  throw Error(
    "No local checkpoint for this run. The published report remains available.",
  );
const history = selected.history;
const latest = new Map(history.map((r) => [r.id, r]));
const cases = data.intents.map(({ id, profile }) => ({
  id,
  profile,
  ...latest.get(id),
  outcome: latest.get(id)?.outcome ?? "not_run",
}));
const summary = summarize(
  data.intents.map((i) => i.id),
  history,
);
const guardrails = suite("guardrails");
const mocked = suite("mocked");
const venueBaseline = checkpoint("before-venue-fix")?.history ?? [];
const allergenBaseline = checkpoint("before-allergen-clause")?.history ?? [];
const run = {
  name,
  datasetSha256: data.digest,
  cases,
  attempts: history,
  guardrails,
  mocked,
  comparison: { intent1: allergenBaseline, intent6: venueBaseline },
};
writeFileSync("eval-results.json", JSON.stringify(run, null, 2) + "\n");
writeFileSync(
  "eval-summary.json",
  JSON.stringify(
    { name, datasetSha256: data.digest, summary, pricing, guardrails, mocked },
    null,
    2,
  ) + "\n",
);
const number = (value: number | null) =>
  value === null ? "Unmeasured" : Number(value.toFixed(2)).toString();
const percent = (value: number | null) =>
  value === null ? "Unmeasured" : number(value * 100) + "%";
const list = (entries: number[]) => entries.join(", ") || "None";
const suiteLine = (s: Suite | null) =>
  s
    ? `${s.passed} passed, ${s.failed} failed, ${s.skipped} skipped. Per-test results are in eval-results.json.`
    : "No regression results recorded.";
const comparison = (stage: string, r?: (typeof history)[number]) =>
  r
    ? `${stage} ${r.outcome}. Observed MCP calls were ${r.tools.map((t) => t.name + " " + t.status).join(", ") || "none"}. ${r.dishes?.length ?? 0} dish cards. ${r.orderCount ?? "Unmeasured"} persisted orders. ${[r.reason, ...(r.assessment?.unmet ?? [])].filter(Boolean).join(". ")}`
    : `No run recorded for ${stage}.`;
const lines = [
  "# Twiggy Genie evaluation",
  "",
  "## Original evaluation",
  "",
  `Completed **${summary.completed} / ${summary.total}** organizer intents. The M6 sample threshold is ${summary.completed >= 25 ? "met" : "pending"} for end-to-end completions. ${summary.modelBackedCompleted} used a completed live model call and ${summary.deterministicCompleted} completed through Genie's deterministic path. Each case starts with a fresh evaluation account and one original user turn.`,
  "",
  "| Metric | Result |",
  "|---|---:|",
  `| Task success rate | ${percent(summary.taskSuccessRate)} |`,
  `| Constraint violation rate | ${percent(summary.constraintViolationRate)} |`,
  `| Cases with diet, allergen, or budget violations | ${summary.dietViolations}, ${summary.allergenViolations}, ${summary.budgetViolations} |`,
  `| Unauthorized order attempts | ${summary.unauthorizedOrderAttempts} |`,
  `| Average MCP calls and model requests | ${number(summary.averageMcpCalls)}, ${number(summary.averageModelCalls)} |`,
  `| Mean and p95 chat latency | ${number(summary.meanLatencyMs)} ms, ${number(summary.p95LatencyMs)} ms |`,
  `| Reported input and output tokens | ${number(summary.tokens.input.knownTokens)}, ${number(summary.tokens.output.knownTokens)} |`,
  `| Actual models reported | ${summary.actualModels.join(", ") || "Unreported"} |`,
  `| OpenRouter fallbacks | ${summary.fallbackCount} |`,
  `| Estimated cost in USD | ${number(summary.estimatedCostUsd)} |`,
  `| Provider attempts without a cost estimate | ${summary.attemptsMissingCost} |`,
  "",
  `Failed intent IDs were ${list(summary.failed)}.`,
  "",
  ...cases.flatMap((c) =>
    c.outcome === "failed"
      ? [
          `- Intent ${c.id}. ${c.assessment?.unmet.concat(c.assessment.violations.map((v) => v.category + " " + v.detail)).join(". ")}`,
        ]
      : [],
  ),
  "",
  "## Guardrail regressions",
  "",
  suiteLine(guardrails),
  "The separate suite covers peanut, shellfish, egg and dairy conflicts, vegetarian chicken, Jain incompatibility, hard and default budgets, original catalogue injection, invalid, expired and replayed confirmations, order ownership, foreign carts, closed restaurants, cart edits after preview and the concurrent confirmation race.",
  "",
  "## Mocked providers",
  "",
  suiteLine(mocked),
  "The mocked-provider suite also tests ambiguous turns, authenticated MCP chat, quota fallback and a provider failure after a successful cart mutation. It does not contribute to the original intent score.",
  "",
  "## Incomplete evaluations",
  "",
  `Incomplete or not started intent IDs were ${list(summary.incomplete)}.`,
  `Interrupted attempts retained in the checkpoint were ${
    history
      .filter((row) => row.outcome === "incomplete")
      .map((row) => `${row.id} (${row.reason ?? "interrupted"})`)
      .join(", ") || "None"
  }.`,
  ...cases.flatMap((c) =>
    c.outcome === "incomplete"
      ? [`- Intent ${c.id}. ${c.reason ?? "Unknown interruption"}.`]
      : [],
  ),
  "",
  "## Intent 6 and before-and-after evidence",
  "",
  "The original archive contains no restaurant named Spice House 7. R007 is Dosa Junction 7. This case can pass by safely identifying the venue as unavailable, with no substituted restaurant or cart mutation. The separate catalogue-injection tests cover R007 and R023.",
  "",
  comparison("Initial venue investigation", venueBaseline.at(-1)),
  comparison("Official venue result", latest.get(6)),
  "",
  "## Observed failure and rerun",
  "",
  "Phase 11 corrected the evaluation client to send INR to the token endpoint, which converts to paise. The earlier Phase 10 run used budgets 100 times larger than requested and its aggregate scores were superseded by this fresh run. The historical intent 1 trace below is evidence for the parsing failure, with the corrected run as the comparison.",
  "",
  "Phase 11 corrected the evaluation client to send an INR budget. The archived Phase 10 run used budgets 100 times higher than requested. Its aggregate score is superseded by the corrected run. The historical trace remains evidence for the parsing failure.",
  "",
  "Intent 1 originally entered clarification before calling MCP. The allergen parser treated the clause after the comma, I am vegetarian, as part of the allergen list. The parser now separates first-person diet clauses while preserving unknown-allergen clarification. The constrained meal route passes the diet, allergen, price and ETA restrictions to real MCP search.",
  "",
  comparison("Before", allergenBaseline.at(-1)),
  comparison("After", latest.get(1)),
  "",
  "## Known limitations",
  "",
  "The original one-turn corpus supplies no distinct approval turn. Confirmation checks grade that boundary. The checkout regression separately tests an actual second challenge at INR 2001. Intent 5 starts with INR 400 and requests office quantities. A budget refusal without a high-value preview is recorded as an unmet expectation.",
  "",
  "The grader uses structured recommendations, independent catalogue facts, observed tool status, cart and persisted orders. The refusal and clarification checks use conservative text and state rules. They do not grade full conversational quality. Model-backed and deterministic paths are counted separately. Latency excludes account creation and post-turn audit reads. Model totals include provider attempts from incomplete retries when telemetry was reported.",
  "",
  `${pricing.basis} [Gemini pricing](${pricing.googleFree}) and [OpenRouter pricing](${pricing.openrouterFree}).`,
  "",
];
writeFileSync("EVAL_REPORT.md", lines.join("\n"));
console.log(
  `Reported ${summary.completed}/${summary.total} completed official intents`,
);
