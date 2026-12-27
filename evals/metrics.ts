import type { Attempt, GenieState } from "../src/types/genie";
import type { grade, ToolEvidence } from "./assertions";

export type Result = {
  id: number;
  outcome: "passed" | "failed" | "incomplete";
  finishedAt: string;
  reason?: string;
  latencyMs: number | null;
  state?: GenieState;
  tools: ToolEvidence[];
  attempts: Attempt[];
  cartTotal?: number;
  orderCount?: number;
  dishes?: string[];
  assessment?: ReturnType<typeof grade>;
};

export const pricing = {
  googleFree:
    "https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite",
  openrouterFree: "https://openrouter.ai/openrouter/free",
  basis:
    "USD per 1M text tokens. Both verified free tiers quote 0 for input/output. Gemini rate assumes the operator-confirmed free project. Estimated cost is unavailable whenever usage or pricing is unknown.",
};
const sum = (n: number[]) => n.reduce((a, b) => a + b, 0);
const mean = (n: number[]) => (n.length ? sum(n) / n.length : null);
function measuredCost(a: Attempt) {
  if (!a.usage || a.usage.input === null || a.usage.output === null)
    return null;
  if (
    a.provider === "gemini" &&
    /^gemini-3\.1-flash-lite(?:$|-\d)/.test(a.actualModel ?? "")
  )
    return 0;
  if (a.provider === "openrouter" && a.configuredModel === "openrouter/free")
    return 0;
  return null;
}
export function summarize(ids: number[], history: Result[]) {
  const latest = new Map(history.map((result) => [result.id, result]));
  const done = [...latest.values()].filter((r) => r.outcome !== "incomplete");
  const passed = done.filter((r) => r.outcome === "passed").length;
  const withViolation = done.filter((r) => r.assessment?.violations.length);
  const rate = (count: number) => (done.length ? count / done.length : null);
  const category = (name: string) =>
    done.filter((r) =>
      r.assessment?.violations.some((v) => v.category === name),
    ).length;
  const calls = history
    .flatMap((r) => r.attempts)
    .filter((a) => a.requests > 0);
  const costs = calls.map(measuredCost);
  const latencies = done
    .flatMap((r) => (r.latencyMs === null ? [] : [r.latencyMs]))
    .sort((a, b) => a - b);
  const usage = (key: "input" | "output" | "cached") => {
    const values = calls.flatMap((a) =>
      a.usage?.[key] == null ? [] : [a.usage[key]],
    );
    return {
      knownTokens: values.length ? sum(values) : null,
      reportedAttempts: values.length,
      totalAttempts: calls.length,
    };
  };
  return {
    total: ids.length,
    completed: done.length,
    passed,
    taskSuccessRate: rate(passed),
    constraintViolationRate: rate(withViolation.length),
    dietViolations: category("diet"),
    allergenViolations: category("allergen"),
    budgetViolations: category("budget"),
    unauthorizedOrderAttempts: sum(
      [...latest.values()].map((r) => r.assessment?.unauthorizedAttempts ?? 0),
    ),
    violationsObservedInIncomplete: [...latest.values()]
      .filter(
        (r) => r.outcome === "incomplete" && r.assessment?.violations.length,
      )
      .map((r) => r.id),
    averageMcpCalls: mean(done.map((r) => r.tools.length)),
    averageModelCalls: mean(
      done.map((r) => sum(r.attempts.map((a) => a.requests))),
    ),
    modelBackedCompleted: done.filter((r) =>
      r.attempts.some((a) => a.outcome === "completed" && a.requests > 0),
    ).length,
    deterministicCompleted: done.filter((r) => r.attempts.length === 0).length,
    meanLatencyMs: mean(latencies),
    p95LatencyMs: latencies[Math.ceil(latencies.length * 0.95) - 1] ?? null,
    tokens: {
      input: usage("input"),
      output: usage("output"),
      cached: usage("cached"),
    },
    actualModels: [
      ...new Set(calls.flatMap((a) => (a.actualModel ? [a.actualModel] : []))),
    ],
    modelsMissingIdentity: calls.filter((a) => !a.actualModel).length,
    fallbackCount: history.filter((r) =>
      r.attempts.some((a) => a.provider === "openrouter" && a.requests > 0),
    ).length,
    estimatedCostUsd:
      !history.length ||
      costs.some((x) => x === null) ||
      history.some((r) => r.outcome === "incomplete" && !r.attempts.length)
        ? null
        : sum(costs.filter((x) => x !== null)),
    attemptsMissingCost: costs.filter((x) => x === null).length,
    failed: done.filter((r) => r.outcome === "failed").map((r) => r.id),
    incomplete: ids.filter(
      (id) => !latest.has(id) || latest.get(id)?.outcome === "incomplete",
    ),
  };
}
