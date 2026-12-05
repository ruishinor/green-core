// Every journey signs in as the group owner, signing the account up if it is missing. With several workers
// the first journeys raced to sign it up and all but one got FAILED_TO_CREATE_USER (hosted benchmark,
// 5 December 2026). Create it once here; the journeys depend on this project.
import { test, expect, request } from "@playwright/test";

const BASE = "http://localhost:4173";
test("the owner account exists", async () => {
  const ctx = await request.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE } });
  // Same owner and password as the journeys (journeys.spec.ts, shared-map.spec.ts) and the config's bootstrap email.
  const data = { email: "anna@example.test", password: "correct horse battery" };
  let r = await ctx.post("/api/auth/sign-in/email", { data });
  if (!r.ok()) r = await ctx.post("/api/auth/sign-up/email", { data: { ...data, name: "Anna" } });
  expect(r.ok(), await r.text()).toBe(true);
  await ctx.dispose();
});
