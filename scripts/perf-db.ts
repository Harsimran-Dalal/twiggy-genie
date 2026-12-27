import { performance } from "node:perf_hooks";
import { Pool } from "pg";
import { writeFileSync, mkdirSync } from "node:fs";
const url = process.env.TWIGGY_PERF_DB_URL;
if (!url || !["127.0.0.1", "localhost"].includes(new URL(url).hostname))
  throw Error(
    "Set TWIGGY_PERF_DB_URL to a disposable loopback PostgreSQL database.",
  );
const pool = new Pool({
  connectionString: url,
  max: 1,
  connectionTimeoutMillis: 5000,
});
type Plan = {
  "Node Type": string;
  "Index Name"?: string;
  "Actual Rows"?: number;
  Plans?: Plan[];
};
type Statement = { sql: string; params?: unknown[] };
const iterations = 20;
const stage = process.argv[2] ?? "local";
if (!/^[a-z0-9-]+$/.test(stage)) throw Error("Use a simple report suffix");
function nodes(plan: Plan): { node: string; index?: string; rows?: number }[] {
  return [
    {
      node: plan["Node Type"],
      index: plan["Index Name"],
      rows: plan["Actual Rows"],
    },
    ...(plan.Plans ?? []).flatMap(nodes),
  ];
}
const connection = await pool.connect();
try {
  const sample = await connection.query<{ user_id: string }>(
    "select user_id from user_profiles order by created_at desc limit 1",
  );
  const actor = sample.rows[0]?.user_id;
  if (!actor)
    throw Error(
      "Create a disposable app user before running the DB benchmark.",
    );
  const variants: Record<string, Statement[]> = {
    city_catalogue: [
      {
        sql: "select r.id, r.city, d.id, d.name, d.price_paise from restaurants r join dishes d on d.restaurant_id=r.id where r.city=$1 order by r.id,d.id",
        params: ["Bengaluru"],
      },
    ],
    menu: [
      {
        sql: "select d.id,d.name,d.price_paise from dishes d join restaurants r on r.id=d.restaurant_id where r.id=$1 and r.city=$2 order by d.id",
        params: ["R001", "Bengaluru"],
      },
    ],
    auth_index_probe: [
      {
        sql: "select user_id from sessions where token_digest=$1 and expires_at>now() and revoked_at is null",
        params: ["0".repeat(64)],
      },
    ],
    empty_cart_legacy: [
      { sql: "begin isolation level repeatable read read only" },
      { sql: "select * from user_profiles where user_id=$1", params: [actor] },
      { sql: "select * from carts where user_id=$1", params: [actor] },
      { sql: "commit" },
    ],
    cart_join: [
      {
        sql: "select p.*,c.*,i.quantity,d.*,r.* from user_profiles p left join carts c on c.user_id=p.user_id left join cart_items i on i.cart_id=c.id left join dishes d on d.id=i.dish_id left join restaurants r on r.id=d.restaurant_id where p.user_id=$1 order by d.id",
        params: [actor],
      },
    ],
  };
  const metrics = [];
  const explainable = /^select /;
  for (const [name, statements] of Object.entries(variants)) {
    const elapsed = [];
    for (let i = 0; i < iterations; i++) {
      const start = performance.now();
      for (const statement of statements)
        await connection.query(statement.sql, statement.params);
      elapsed.push(performance.now() - start);
    }
    elapsed.sort((a, b) => a - b);
    const plans = [];
    for (const statement of statements.filter((s) => explainable.test(s.sql))) {
      const result = await connection.query(
        "explain (analyze,buffers,format json) " + statement.sql,
        statement.params,
      );
      const output = result.rows[0]["QUERY PLAN"][0] as {
        "Planning Time": number;
        "Execution Time": number;
        Plan: Plan;
      };
      plans.push({
        planningMs: output["Planning Time"],
        executionMs: output["Execution Time"],
        nodes: nodes(output.Plan),
      });
    }
    metrics.push({
      name,
      sqlStatements: statements.length,
      medianMs: elapsed[Math.floor(elapsed.length / 2)],
      p95Ms: elapsed[Math.ceil(elapsed.length * 0.95) - 1],
      plans,
    });
  }
  mkdirSync("reports", { recursive: true });
  writeFileSync(
    "reports/performance-db-" + stage + ".json",
    JSON.stringify(
      {
        iterations,
        scope:
          "Warm local read probes. Cart legacy is the prior empty-cart statement sequence. Auth probe is an index miss using a synthetic digest. Timings do not include app middleware or remote handshake.",
        metrics,
      },
      null,
      2,
    ) + "\n",
  );
  console.log("Measured", metrics.length, "database paths");
} finally {
  connection.release();
  await pool.end();
}
