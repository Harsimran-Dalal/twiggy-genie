import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const runs = [
  {
    group: "guardrails",
    files: [
      "tests/integration/auth.test.ts",
      "tests/integration/commerce.test.ts",
      "tests/integration/database.test.ts",
      "tests/integration/checkout-native.test.ts",
    ],
  },
  {
    group: "mocked",
    files: [
      "tests/unit/genie-provider.test.ts",
      "tests/integration/genie.test.ts",
    ],
  },
];
type Output = {
  testResults: {
    name: string;
    assertionResults: { fullName: string; status: string }[];
  }[];
};
mkdirSync("evals/results", { recursive: true });
let errors = false;
for (const { group, files } of runs) {
  const temporary = `evals/results/${randomUUID()}.vitest.json`;
  const test = spawnSync(
    process.execPath,
    [
      "node_modules/vitest/vitest.mjs",
      "run",
      ...files,
      "--reporter=default",
      "--reporter=json",
      "--outputFile.json=" + temporary,
    ],
    { stdio: "inherit", env: { ...process.env, TWIGGY_RUN_LIVE_AI: "0" } },
  );
  if (test.status !== 0) errors = true;
  try {
    const output = JSON.parse(readFileSync(temporary, "utf8")) as Output;
    const cases = output.testResults.flatMap((result) =>
      result.assertionResults.map(({ fullName, status }) => ({
        name: fullName,
        status,
      })),
    );
    writeFileSync(
      `evals/results/${group}.json`,
      JSON.stringify(
        {
          group,
          passed: cases.filter((t) => t.status === "passed").length,
          failed: cases.filter((t) => t.status === "failed").length,
          skipped: cases.filter((t) =>
            ["skipped", "pending", "todo"].includes(t.status),
          ).length,
          cases,
        },
        null,
        2,
      ) + "\n",
    );
  } finally {
    rmSync(temporary, { force: true });
  }
}
if (errors) process.exitCode = 1;
