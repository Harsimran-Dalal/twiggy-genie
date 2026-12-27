import { chromium, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";

const [
  base = "http://127.0.0.1:4328",
  stage = "local",
  mode = "production",
  repeats = "3",
] = process.argv.slice(2);
const address = new URL(base);
if (
  !["localhost", "127.0.0.1"].includes(address.hostname) ||
  !/^[a-z0-9-]+$/.test(stage + "-" + mode)
)
  throw Error("Use a disposable loopback app and simple report names.");
const samples = Number(repeats);
if (!Number.isSafeInteger(samples) || samples < 1 || samples > 30)
  throw Error("Repeat count must be 1 to 30.");
const origin = address.origin;
const routes = [
  ["/", "/genie", "Chat with Genie", "Chat with Genie"],
  ["/genie", "/discover", "Discover restaurants", "Discover delicious food"],
  [
    "/discover",
    "/restaurants/R001",
    "View menu for The Dosa House",
    "The Dosa House",
  ],
  ["/restaurants/R001", "/cart", "View cart", "Cart"],
  ["/cart", "/genie", "Chat with Genie", "Chat with Genie"],
  ["/genie", "/orders", "My orders", "My orders"],
  ["/orders", "/preferences", "Preferences", "Food preferences"],
  ["/preferences", "/profile", "Profile", "Your profile"],
  ["/profile", "/discover", "Discover restaurants", "Discover delicious food"],
] as const;

declare global {
  interface Window {
    perf95: Signal;
  }
}
type Signal = {
  start: number;
  visual: number | null;
  tasks: number[];
  shifts: number[];
  entries: PerformanceResourceTiming[];
  lcp: number | null;
};
async function setup(page: Page) {
  await page.goto(origin);
  const states = await page.evaluate(async (email) => {
    const headers = { "Content-Type": "application/json" };
    const signup = await fetch("/api/auth/signup", {
      method: "POST",
      headers,
      body: JSON.stringify({
        email,
        name: "Performance fixture",
        password: "Disposable test password",
        city: "Bengaluru",
        diet: "veg",
      }),
    });
    const patch = await fetch("/api/profile", {
      method: "PATCH",
      headers,
      body: JSON.stringify({
        latitude: 12.9716,
        longitude: 77.5946,
        budget: 1200,
        address: "Simulator address",
      }),
    });
    return [signup.status, patch.status];
  }, randomUUID() + "@example.test");
  if (states.some((status) => status >= 400))
    throw Error("Could not create disposable account: " + states.join(","));
}
const testBrowser = await chromium.launch({
  args: ["--disable-background-networking"],
});
const session = await testBrowser.newContext({
  viewport: { width: 1440, height: 900 },
});
const page = await session.newPage();
await page.addInitScript("globalThis.__name = (fn) => fn;");
await page.addInitScript(() => {
  const state: Signal = {
    start: 0,
    visual: null,
    tasks: [],
    shifts: [],
    entries: [],
    lcp: null,
  };
  Object.assign(window, { perf95: state });
  for (const type of ["longtask", "layout-shift", "largest-contentful-paint"]) {
    if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (type === "largest-contentful-paint") state.lcp = entry.startTime;
        if (entry.startTime < state.start) continue;
        if (type === "longtask") state.tasks.push(entry.duration);
        if (type === "layout-shift") {
          const shift = entry as PerformanceEntry & {
            value: number;
            hadRecentInput: boolean;
          };
          if (!shift.hadRecentInput) state.shifts.push(shift.value);
        }
      }
    }).observe({ type, buffered: true });
  }
});

async function markOnClick(page: Page, selector: string) {
  await page.evaluate((selector) => {
    const state = window.perf95;
    window.addEventListener(
      "click",
      () => {
        state.start = performance.now();
        state.visual = null;
        state.tasks = [];
        state.shifts = [];
        const original = document.querySelector(selector),
          path = location.pathname;
        const inspect = () => {
          if (state.visual !== null) return;
          if (
            location.pathname !== path ||
            document.querySelector(selector) !== original ||
            document.querySelector("[data-nav-pending], [data-route-loading]")
          ) {
            state.visual = performance.now() - state.start;
            return;
          }
          if (performance.now() - state.start < 10000)
            requestAnimationFrame(inspect);
        };
        requestAnimationFrame(inspect);
      },
      { once: true, capture: true },
    );
  }, selector);
}
async function snapshot(start?: number) {
  return page.evaluate((explicit) => {
    const state = window.perf95;
    const now = performance.now(),
      since = explicit ?? state.start;
    const entries = (
      performance.getEntriesByType("resource") as PerformanceResourceTiming[]
    ).filter(
      (e) =>
        e.startTime >= since &&
        e.responseEnd <= now &&
        new URL(e.name).origin === location.origin,
    );
    const navigation = performance.getEntriesByType(
      "navigation",
    )[0] as PerformanceNavigationTiming;
    const matches = (pattern: RegExp) =>
      entries
        .filter((e) => pattern.test(new URL(e.name).pathname))
        .reduce((sum, e) => sum + e.transferSize, 0);
    const api = entries.filter((e) =>
      new URL(e.name).pathname.startsWith("/api/"),
    );
    const wait = entries
      .filter(
        (e) => new URL(e.name).searchParams.has("_rsc") && e.requestStart > 0,
      )
      .map((e) => Math.round(e.responseStart - e.requestStart));
    return {
      usefulMs: Math.round(now - since),
      visualMs: state.visual === null ? null : Math.round(state.visual),
      serverWaitMs: wait.length
        ? Math.max(...wait)
        : explicit === 0
          ? Math.round(navigation.responseStart - navigation.requestStart)
          : null,
      apiCalls: api.length,
      scriptBytes: matches(/\.js$/),
      imageBytes: matches(/(?:\/_next\/image|\.(?:png|webp|jpg|avif)$)/),
      longTasks: state.tasks.length,
      longTaskMs: Math.round(state.tasks.reduce((a, b) => a + b, 0)),
      cls: state.shifts.reduce((a, b) => a + b, 0),
      lcpMs: state.lcp === null ? null : Math.round(state.lcp),
    };
  }, start);
}
const results: {
  route: string;
  cache: string;
  sample: number;
  metrics: Awaited<ReturnType<typeof snapshot>>;
}[] = [];
try {
  await page.goto(origin, { waitUntil: "load" });
  await page.waitForTimeout(420);
  const opening = await snapshot(0);
  results.push({
    route: "landing",
    cache: "first visit",
    sample: 1,
    metrics: opening,
  });
  await setup(page);
  for (let sample = 1; sample <= samples; sample++) {
    for (const [source, destination, link, heading] of routes) {
      await page.goto(origin + source, { waitUntil: "domcontentloaded" });
      const anchor = page
        .getByRole("link", { name: link, exact: true })
        .first();
      await anchor.waitFor();
      for (const cache of ["uncached router", "warm history"]) {
        await markOnClick(page, "h1");
        await anchor.evaluate((link: HTMLElement) => link.click());
        await page.waitForURL(origin + destination);
        await page
          .getByRole("heading", { name: heading, exact: true })
          .first()
          .waitFor();
        results.push({
          route: source + " → " + destination,
          cache,
          sample,
          metrics: await snapshot(),
        });
        if (cache === "uncached router") {
          const before = Date.now();
          await page.goBack({ waitUntil: "commit" });
          await page.waitForURL(origin + source);
          await anchor.waitFor();
          if (source === "/profile")
            results.push({
              route: "browser back",
              cache: "warm history",
              sample,
              metrics: { ...(await snapshot()), usefulMs: Date.now() - before },
            });
          if (source === "/profile") {
            const forward = Date.now();
            await page.goForward({ waitUntil: "commit" });
            await page
              .getByRole("heading", { name: heading, exact: true })
              .first()
              .waitFor();
            results.push({
              route: "browser forward",
              cache: "warm history",
              sample,
              metrics: {
                ...(await snapshot()),
                usefulMs: Date.now() - forward,
              },
            });
            await page.goBack({ waitUntil: "commit" });
            await anchor.waitFor();
          }
        }
      }
    }
    await page.goto(origin + "/discover");
    await page
      .getByRole("searchbox", { name: "Restaurant or dish", exact: true })
      .fill("dosa");
    const start = await page.evaluate(() => performance.now());
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page
      .getByRole("heading", { name: "Restaurants serving dosa" })
      .waitFor();
    results.push({
      route: "search dosa",
      cache: "uncached router",
      sample,
      metrics: await snapshot(start),
    });
  }
  await page.goto(origin + "/genie");
  const chat = page.getByLabel("Message Genie");
  await chat.fill("Show dish D0001");
  const started = await page.evaluate(() => performance.now());
  await chat.press("Enter");
  const card = page
    .getByRole("region", { name: "Food recommendations" })
    .getByRole("button", { name: "Add Mysore Masala Dosa", exact: true })
    .first();
  await card.waitFor();
  const chatTrace = await page
    .getByRole("list", { name: "Tool activity" })
    .innerText();
  const chatMeasure = {
    ...(await snapshot(started)),
    toolTrace: chatTrace.replaceAll(/\n+/g, " "),
  };

  mkdirSync("reports", { recursive: true });
  const data = {
    environment: {
      mode,
      node: process.version,
      origin,
      viewport: "1440x900",
      repeats: samples,
      region: "loopback only",
    },
    results,
    deterministicMcpChat: chatMeasure,
    method:
      "First hard load plus router-cold and history-warm link transitions. Document GET establishes each origin. A scripted native anchor click avoids intentional hover warming. Useful means the expected heading or search result is visible. Visual means the first requestAnimationFrame observing a route, pending indicator, or heading change. API and transfer totals stop at useful content. LCP applies to document navigation only. Browser back/forward use host elapsed time for usefulMs; other columns are not reliable for history hops.",
  };
  writeFileSync(
    `reports/performance-${stage}-${mode}.json`,
    JSON.stringify(data, null, 2) + "\n",
  );
  console.log("Measured", results.length, "navigation samples in", mode);
} finally {
  await testBrowser.close();
}
