// GC-ADR-003: runtime guards of the reference server, exercised on the real
// entry point in a child process (startup, readiness, headers, body limit,
// graceful stop). Uses the disposable test database from global-setup.
import { describe, expect, it } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";

const entry = new URL("../apps/server/src/main.ts", import.meta.url).pathname;

function start(port: number, env: Record<string, string> = {}) {
  const child = spawn(process.execPath, [entry], {
    env: { ...process.env, NODE_ENV: "test", PORT: String(port), GC_BASE_URL: `http://localhost:${port}`, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout!.on("data", (d) => { output += d; });
  child.stderr!.on("data", (d) => { output += d; });
  return { child, output: () => output };
}
async function waitLive(port: number, child: ChildProcess) {
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw new Error("server exited during startup");
    try { if ((await fetch(`http://127.0.0.1:${port}/livez`)).ok) return; } catch { /* not yet listening */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("server did not start");
}
async function stopped(child: ChildProcess, signal: NodeJS.Signals = "SIGTERM") {
  const exit = once(child, "exit");
  child.kill(signal);
  const [code] = await exit;
  return code as number | null;
}

describe("server runtime configuration", () => {
  it("refuses invalid numeric settings at startup instead of guessing", async () => {
    const { intEnv } = await import("../apps/server/src/config.ts");
    expect(intEnv("X", 5, 1, 10, {})).toBe(5);
    expect(intEnv("X", 5, 1, 10, { X: "7" })).toBe(7);
    expect(() => intEnv("X", 5, 1, 10, { X: "abc" })).toThrow(/whole number/);
    expect(() => intEnv("X", 5, 1, 10, { X: "11" })).toThrow(/between/);
    expect(() => intEnv("X", 5, 1, 10, { X: "-1" })).toThrow(/whole number/);
    const { child, output } = start(8796, { GC_MAX_BODY_BYTES: "lots" });
    const [code] = await once(child, "exit");
    expect(code).not.toBe(0);
    expect(output()).toContain("GC_MAX_BODY_BYTES must be a whole number");
  });
});

describe("server runtime guards", () => {
  it("serves liveness and readiness, sets defensive headers, limits bodies and stops cleanly", async () => {
    const port = 8797;
    const { child, output } = start(port, { GC_MAX_BODY_BYTES: String(64 * 1024) });
    try {
      await waitLive(port, child);
      const ready = await fetch(`http://127.0.0.1:${port}/healthz`);
      expect(ready.status).toBe(200);
      expect(await ready.json()).toEqual({ ok: true });
      expect(ready.headers.get("cache-control")).toBe("no-store");
      for (const r of [ready, await fetch(`http://127.0.0.1:${port}/api/workspaces`)]) {
        expect(r.headers.get("x-content-type-options")).toBe("nosniff");
        expect(r.headers.get("x-frame-options")).toBe("DENY");
        expect(r.headers.get("referrer-policy")).toBe("no-referrer");
        expect(r.headers.get("content-security-policy")).toBe("default-src 'none'; frame-ancestors 'none'");
      }
      // Oversized bodies are refused before authentication or parsing, with
      // and without a declared length; a normal-sized request still reaches auth.
      const big = JSON.stringify({ email: "x@example.test", password: "p".repeat(70 * 1024) });
      const declared = await fetch(`http://127.0.0.1:${port}/api/auth/sign-in/email`, {
        method: "POST", headers: { "content-type": "application/json", origin: `http://localhost:${port}` }, body: big });
      expect(declared.status).toBe(413);
      expect(await declared.json()).toEqual({ error: "too large" });
      const streamed = await fetch(`http://127.0.0.1:${port}/api/workspaces/00000000-0000-4000-8000-000000000000/push`, {
        method: "POST", headers: { "content-type": "application/json", origin: `http://localhost:${port}` },
        body: new Blob([big]).stream(), duplex: "half" } as RequestInit);
      expect(streamed.status).toBe(413);
      const small = await fetch(`http://127.0.0.1:${port}/api/auth/sign-in/email`, {
        method: "POST", headers: { "content-type": "application/json", origin: `http://localhost:${port}` },
        body: JSON.stringify({ email: "nobody@example.test", password: "not the password" }) });
      expect(small.status).not.toBe(413);
      expect(small.status).toBeLessThan(500);
      expect(await stopped(child)).toBe(0);
      expect(output()).toContain("SIGTERM: stopping");
    } finally { if (child.exitCode === null) child.kill("SIGKILL"); }
  });

  it("reports not ready, without details, when the database cannot be reached", async () => {
    const port = 8798;
    const unreachable = "postgres://gc_app:gc_app_dev@127.0.0.1:5999/greencore_test";
    const { child, output } = start(port, { GC_APP_DATABASE_URL: unreachable, GC_DB_CONNECT_TIMEOUT_MS: "500", GC_DB_READINESS_TIMEOUT_MS: "1000" });
    try {
      await waitLive(port, child);
      const r = await fetch(`http://127.0.0.1:${port}/healthz`);
      expect(r.status).toBe(503);
      const body = await r.text();
      expect(JSON.parse(body)).toEqual({ ok: false });
      expect(body).not.toContain("5999");
      expect((await fetch(`http://127.0.0.1:${port}/livez`)).status).toBe(200);
      expect(await stopped(child, "SIGINT")).toBe(0);
      expect(output()).not.toMatch(/Unhandled|uncaught/i);
    } finally { if (child.exitCode === null) child.kill("SIGKILL"); }
  });

  it("cuts off a stuck query at the statement timeout instead of holding the connection", async () => {
    const { createPool } = await import("../apps/server/src/db.ts");
    const { config } = await import("../apps/server/src/config.ts");
    const p = createPool(process.env.GC_APP_DATABASE_URL!, 1, "test", { ...config.db, statementTimeoutMs: 300 });
    try {
      await expect(p.query("select pg_sleep(5)")).rejects.toThrow(/statement timeout/);
      expect((await p.query("select 1 as ok")).rows[0].ok).toBe(1);
    } finally { await p.end(); }
  });
});
