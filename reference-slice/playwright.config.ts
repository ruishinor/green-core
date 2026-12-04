import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "e2e", timeout: 60_000, retries: 0, workers: 1,
  testIgnore: process.env.GC_RUN_PERF === "1" ? [] : ["**/perf.spec.ts"],
  reporter: [["list"], ["json", { outputFile: "e2e-results.json" }]],
  use: { baseURL: "http://localhost:4173", trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: { command: "VITE_E2E=1 VITE_ARCGIS_API_KEY=e2e-test-key npm run build -w @gc/web && npm run preview -w @gc/web", url: "http://localhost:4173", reuseExistingServer: false, timeout: 120_000 },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
    // Playwright WebKit on Linux approximates Safari's engine; it is NOT iOS Safari (EXP-01).
    { name: "mobile-webkit", use: { ...devices["iPhone 15"] } },
  ],
});
