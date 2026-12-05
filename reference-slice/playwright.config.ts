import { defineConfig, devices } from "@playwright/test";
// Workers: GC_PW_WORKERS, else Playwright's default (half the CPU cores). Specs are independent: each test has
// its own browser context, and spec servers and profiles use free ports and temporary folders. CI sets the
// measured count per job (docs/08-assurance/test-execution.md).
const workers = Number(process.env.GC_PW_WORKERS) || undefined;
export default defineConfig({
  testDir: "e2e", timeout: 60_000, retries: 0, workers,
  testIgnore: process.env.GC_RUN_PERF === "1" ? [] : ["**/perf.spec.ts"],
  reporter: [["list"], ["json", { outputFile: "e2e-results.json" }], ...(process.env.CI ? [["github"] as ["github"]] : [])],
  use: { baseURL: "http://localhost:4173", trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: { command: "VITE_E2E=1 VITE_ARCGIS_API_KEY=e2e-test-key npm run build -w @gc/web && npm run preview -w @gc/web", url: "http://localhost:4173", reuseExistingServer: false, timeout: 120_000 },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
    // Playwright WebKit on Linux approximates Safari's engine; it is NOT iOS Safari (EXP-01).
    { name: "mobile-webkit", use: { ...devices["iPhone 15"] } },
  ],
});
