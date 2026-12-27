import { readFileSync, writeFileSync, existsSync } from "node:fs";

type Metrics = {
  usefulMs: number;
  visualMs: number | null;
  serverWaitMs: number | null;
  apiCalls: number;
  scriptBytes: number;
  imageBytes: number;
  longTasks: number;
  longTaskMs: number;
  cls: number;
  lcpMs: number | null;
};
type Benchmark = {
  environment: Record<string, unknown>;
  method: string;
  results: { route: string; cache: string; sample: number; metrics: Metrics }[];
  deterministicMcpChat: Metrics & { toolTrace: string };
};
const read = <T>(path: string) =>
  existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : null;
const modes = ["development", "production"] as const;
const stages = ["before", "after"] as const;
const percentile = (values: (number | null)[], fraction: number) => {
  const sorted = values.filter((n) => n !== null).sort((a, b) => a - b);
  return sorted.length ? sorted[Math.ceil(sorted.length * fraction) - 1] : null;
};
const cells = (n: number | null, digits = 0) =>
  n === null ? "—" : n.toFixed(digits);
const median = (v: (number | null)[]) => percentile(v, 0.5);
const stats = (v: (number | null)[]) => ({
  samples: v.filter((n) => n !== null).length,
  median: median(v),
  p95: v.filter((n) => n !== null).length >= 20 ? percentile(v, 0.95) : null,
});
const percentage = (a: number | null, b: number | null) =>
  a === null || b === null || a === 0
    ? "—"
    : (((a - b) * 100) / a).toFixed(1) + "%";
const buckets = ["uncached router", "warm history"] as const;
const onlyHops = (b: Benchmark | null, cache: string) =>
  b?.results.filter((r) => r.route.startsWith("/") && r.cache === cache) ?? [];
const grouped = Object.fromEntries(
  stages.map((stage) => [
    stage,
    Object.fromEntries(
      modes.map((mode) => [
        mode,
        read<Benchmark>(`reports/performance-${stage}-${mode}.json`),
      ]),
    ),
  ]),
);
const sql = read<{
  scope: string;
  metrics: {
    name: string;
    sqlStatements: number;
    medianMs: number;
    p95Ms: number;
  }[];
}>("reports/performance-db-after.json");
for (const stage of stages) {
  const selected = grouped[stage];
  if (modes.some((mode) => !selected[mode])) continue;
  const summaries = Object.fromEntries(
    modes.map((mode) => [
      mode,
      Object.fromEntries(
        buckets.map((cache) => [
          cache,
          stats(onlyHops(selected[mode], cache).map((r) => r.metrics.usefulMs)),
        ]),
      ),
    ]),
  );
  writeFileSync(
    `reports/performance-${stage}.json`,
    JSON.stringify(
      {
        raw: selected,
        summaries,
        databaseProbes: stage === "after" ? sql : null,
      },
      null,
      2,
    ) + "\n",
  );
  const lines = [
    `# Performance ${stage}`,
    "",
    "Windows Chromium, 1440 × 900, Node 24 and disposable loopback PostgreSQL. Use the per-mode JSON for individual observations. Router-cold samples start on a fresh document at the source route. History-warm samples repeat the same transition. Per-route medians use three observations. Aggregate navigation p95 uses 27 observations in each mode and bucket.",
    "",
  ];
  for (const mode of modes) {
    const b = selected[mode]!;
    lines.push(
      `## ${mode}`,
      "",
      "| Navigation | Router-cold median ms | History-warm median ms |",
      "|---|---:|---:|",
    );
    for (const route of [
      ...new Set(
        b.results.filter((r) => r.route !== "landing").map((r) => r.route),
      ),
    ]) {
      lines.push(
        `| ${route} | ${cells(median(b.results.filter((r) => r.route === route && r.cache === buckets[0]).map((r) => r.metrics.usefulMs)))} | ${cells(median(b.results.filter((r) => r.route === route && r.cache === buckets[1]).map((r) => r.metrics.usefulMs)))} |`,
      );
    }
    for (const cache of buckets) {
      const r = onlyHops(b, cache),
        s = stats(r.map((row) => row.metrics.usefulMs));
      lines.push(
        "",
        `${cache} aggregate median ${cells(s.median)} ms and p95 ${cells(s.p95)} ms. Median server wait ${cells(median(r.map((row) => row.metrics.serverWaitMs)))} ms for observed RSC responses. Median first visible route feedback ${cells(median(r.map((row) => row.metrics.visualMs)))} ms.`,
      );
    }
    const initial = b.results[0].metrics;
    lines.push(
      "",
      `First document LCP ${cells(initial.lcpMs)} ms, TTFB ${cells(initial.serverWaitMs)} ms, script transfer ${initial.scriptBytes} bytes, image transfer ${initial.imageBytes} bytes and observed CLS ${cells(initial.cls, 4)}. This document sample was captured once per mode.`,
      "",
      `Deterministic authenticated chat returned a dish card in ${b.deterministicMcpChat.usefulMs} ms. Tool activity was “${b.deterministicMcpChat.toolTrace}”. This turn required no model inference.`,
      "",
    );
  }
  if (stage === "after" && sql) {
    lines.push(
      "## Local database probes",
      "",
      sql.scope,
      "",
      "| Path | SQL statements | Median ms | p95 ms |",
      "|---|---:|---:|---:|",
      ...sql.metrics.map(
        (m) =>
          `| ${m.name} | ${m.sqlStatements} | ${m.medianMs.toFixed(3)} | ${m.p95Ms.toFixed(3)} |`,
      ),
    );
  }
  lines.push(
    "",
    "The report does not attribute browser waits to WAN latency. It does not report a provider's first-token time, lab INP, or React production render counts.",
  );
  writeFileSync(`reports/performance-${stage}.md`, lines.join("\n") + "\n");
}
const before = grouped.before.production,
  after = grouped.after.production;
if (before && after) {
  const rows = [];
  for (const cache of buckets) {
    const a = onlyHops(before, cache),
      b = onlyHops(after, cache);
    rows.push([
      `Navigation median (${cache}), ms`,
      median(a.map((r) => r.metrics.usefulMs)),
      median(b.map((r) => r.metrics.usefulMs)),
    ]);
    rows.push([
      `Navigation p95 (${cache}), ms`,
      stats(a.map((r) => r.metrics.usefulMs)).p95,
      stats(b.map((r) => r.metrics.usefulMs)).p95,
    ]);
    for (const [metric, label] of [
      ["visualMs", "Visual feedback, ms"],
      ["serverWaitMs", "RSC wait, ms"],
      ["apiCalls", "API calls by useful content"],
      ["scriptBytes", "JS transfer bytes"],
      ["imageBytes", "Image transfer bytes"],
      ["longTaskMs", "Long main-thread tasks, ms"],
    ] as const)
      rows.push([
        `${label} (${cache})`,
        median(a.map((r) => r.metrics[metric])),
        median(b.map((r) => r.metrics[metric])),
      ]);
  }
  for (const r of [
    ...new Set(onlyHops(before, buckets[0]).map((r) => r.route)),
  ]) {
    rows.push([
      `${r} router-cold median, ms`,
      median(
        onlyHops(before, buckets[0])
          .filter((x) => x.route === r)
          .map((x) => x.metrics.usefulMs),
      ),
      median(
        onlyHops(after, buckets[0])
          .filter((x) => x.route === r)
          .map((x) => x.metrics.usefulMs),
      ),
    ]);
  }
  const search = (b: Benchmark) =>
    median(
      b.results
        .filter((r) => r.route === "search dosa")
        .map((r) => r.metrics.usefulMs),
    );
  rows.push(
    ["Dosa search, ms", search(before), search(after)],
    [
      "Landing LCP, ms",
      before.results[0].metrics.lcpMs,
      after.results[0].metrics.lcpMs,
    ],
    [
      "Landing transfer JS, bytes",
      before.results[0].metrics.scriptBytes,
      after.results[0].metrics.scriptBytes,
    ],
    [
      "Landing transfer images, bytes",
      before.results[0].metrics.imageBytes,
      after.results[0].metrics.imageBytes || null,
    ],
    [
      "Deterministic chat to dish card, ms",
      before.deterministicMcpChat.usefulMs,
      after.deterministicMcpChat.usefulMs,
    ],
  );
  const tool = (b: Benchmark) =>
    Number(
      /search_restaurants (\d+) ms/.exec(
        b.deterministicMcpChat.toolTrace,
      )?.[1] ?? NaN,
    );
  if (Number.isFinite(tool(before)) && Number.isFinite(tool(after)))
    rows.push(["MCP search tool single sample, ms", tool(before), tool(after)]);
  const lines = [
    "# Local production comparison",
    "",
    "Positive percentages mean lower measured values. Measurements are local. A blank landing image transfer value means the sample recorded no completed image requests before the cutoff.",
    "",
    "| Metric | Before | After | Improvement |",
    "|---|---:|---:|---:|",
    ...rows.map(
      ([label, a, b]) =>
        `| ${label} | ${cells(a as number | null)} | ${cells(b as number | null)} | ${percentage(a as number | null, b as number | null)} |`,
    ),
  ];
  writeFileSync("reports/performance-comparison.md", lines.join("\n") + "\n");
}
