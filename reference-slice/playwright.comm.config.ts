import { defineConfig, devices } from "@playwright/test";
// Multi-account communication journeys: a real API server on a disposable database, the app built with
// messages switched on, and /api forwarded through the preview server so both share one origin.
const db = { GC_APP_DATABASE_URL: "postgres://gc_app:gc_app_dev@localhost:5432/greencore_test", GC_OWNER_DATABASE_URL: "postgres://gc_owner:gc_owner_dev@localhost:5432/greencore_test" };
// Workers: GC_PW_WORKERS, else Playwright's default. Each test signs up its own accounts (named by project
// and test) and creates its own groups; they share the server and the owner account, created once by the
// "owner" setup project before any journey starts.
const workers = Number(process.env.GC_PW_WORKERS) || undefined;
export default defineConfig({
  testDir: "e2e-comm", timeout: 90_000, retries: 0, workers,
  reporter: [["list"], ["json", { outputFile: "e2e-comm-results.json" }], ...(process.env.CI ? [["github"] as ["github"]] : [])],
  use: { baseURL: "http://localhost:4173", trace: "retain-on-failure", screenshot: "only-on-failure",
    launchOptions: process.env.GC_CHROMIUM_PATH ? { executablePath: process.env.GC_CHROMIUM_PATH } : {} },
  webServer: [
    { command: "node scripts/comm-e2e-server.ts", url: "http://127.0.0.1:8787/livez", reuseExistingServer: false, timeout: 60_000,
      env: { ...db, GC_BASE_URL: "http://localhost:8787", PORT: "8787", GC_BOOTSTRAP_OWNER_EMAIL: "anna@example.test", GC_COMM_TICK_MS: "1000", GC_COMM: "synthetic" } },
    { command: "VITE_E2E=1 VITE_COMM=1 npm run build -w @gc/web && GC_API_PROXY=http://127.0.0.1:8787 npm run preview -w @gc/web", url: "http://localhost:4173", reuseExistingServer: false, timeout: 180_000 },
  ],
  projects: [
    { name: "owner", testMatch: /owner\.setup\.ts/ },
    { name: "desktop-chromium", dependencies: ["owner"], use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile-chromium", dependencies: ["owner"], use: { ...devices["Pixel 7"] } },
    // Safari's engine. Not an iPhone: no real Safari, home-screen app or push service (handbook §8).
    { name: "mobile-webkit", dependencies: ["owner"], use: { ...devices["iPhone 15"] } },
    { name: "desktop-webkit", dependencies: ["owner"], use: { ...devices["Desktop Safari"], viewport: { width: 1280, height: 800 } } },
  ],
});
