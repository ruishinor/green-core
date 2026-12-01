import { defineConfig } from "vitest/config";
export default defineConfig({ test: {
  include: ["tests/**/*.test.ts"], testTimeout: 30000, fileParallelism: false,
  globalSetup: ["tests/global-setup.ts"],
  env: {
    GC_APP_DATABASE_URL: "postgres://gc_app:gc_app_dev@localhost:5432/greencore_test",
    GC_OWNER_DATABASE_URL: "postgres://gc_owner:gc_owner_dev@localhost:5432/greencore_test",
    GC_BASE_URL: "http://localhost:8799", PORT: "8799", GC_ENABLE_FAULTS: "1",
    GC_BOOTSTRAP_OWNER_EMAIL: "anna@example.test",
  } } });
