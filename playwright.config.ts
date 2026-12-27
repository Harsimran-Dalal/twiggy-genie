import { defineConfig, devices } from "@playwright/test";

const existing = process.env.TWIGGY_E2E_BASE_URL;
const baseURL = existing ?? "http://127.0.0.1:4317";
if (
  existing &&
  !["127.0.0.1", "localhost"].includes(new URL(existing).hostname)
)
  throw Error("Use a disposable loopback app.");

export default defineConfig({
  testDir: "./tests/e2e",
  use: { baseURL },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: existing
    ? undefined
    : {
        command: "npm run start -- --hostname 127.0.0.1 --port 4317",
        url: `${baseURL}/healthz`,
        timeout: 60_000,
      },
});
