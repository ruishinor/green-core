// Client half of the op-log protocol. Safe to call repeatedly; safe to interrupt at any point.
import type { OpResult } from "@gc/domain";
import type { GreenCoreDB } from "./local-db.ts";

export interface SyncDeps { baseUrl: string; fetch: typeof fetch; headers?: () => Record<string, string> }
export interface SyncReport { pushed: number; duplicates: number; conflicts: number; rejected: number; pulled: number; error?: string }

// Prevent overlapping runs for the same local database and workspace in one JS realm.
// Web Locks also coordinate separate tabs where supported. Never return another
// caller's report or reuse its credentials. Cross-device causality is a separate gate.
const active = new Set<string>();
const busyReport = (): SyncReport => ({ pushed: 0, duplicates: 0, conflicts: 0, rejected: 0, pulled: 0, error: "sync already in progress" });
export async function syncOnce(db: GreenCoreDB, workspaceId: string, deps: SyncDeps): Promise<SyncReport> {
  const key = JSON.stringify([db.name, workspaceId]);
  if (active.has(key)) return busyReport();
  active.add(key);
  try {
    const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
    if (locks) return await locks.request("green-core-sync:" + key, { ifAvailable: true }, lock =>
      lock ? syncUnlocked(db, workspaceId, deps) : Promise.resolve(busyReport()));
    return await syncUnlocked(db, workspaceId, deps);
  } catch (e) {
    return { ...busyReport(), error: String((e as Error).message ?? e) };
  } finally { active.delete(key); }
}

async function syncUnlocked(db: GreenCoreDB, workspaceId: string, deps: SyncDeps): Promise<SyncReport> {
  const rep: SyncReport = { pushed: 0, duplicates: 0, conflicts: 0, rejected: 0, pulled: 0 };
  try {
    // 1. Push in creation order. Entries stay in the outbox until the server has answered.
    // Read-and-mark is ONE transaction. repo.ts merges new edits into entries with attempts === 0;
    // if reading and marking were separate, an edit merged in between would be overwritten by the
    // bulkPut below and silently lost (latent race found in code review, Volume 07 §race-1).
    const batch = await db.transaction("rw", db.outbox, async () => {
      const b = (await db.outbox.where("workspaceId").equals(workspaceId).sortBy("createdAt")).slice(0, 200)
        .map((e) => ({ ...e, attempts: e.attempts + 1 }));
      await db.outbox.bulkPut(b);
      return b;
    });
    if (batch.length) {
      const res = await deps.fetch(`${deps.baseUrl}/api/workspaces/${workspaceId}/push`, {
        method: "POST", headers: { "content-type": "application/json", ...deps.headers?.() },
        body: JSON.stringify({ ops: batch.map((b) => b.op) }) });
      if (!res.ok) throw new Error(`push HTTP ${res.status}`);
      const { results } = (await res.json()) as { results: OpResult[] };
      if (!Array.isArray(results) || results.some((r) => !r || typeof r.opId !== "string" ||
        !["applied", "duplicate", "conflict", "rejected"].includes(r.status) ||
        ((r.status === "applied" || r.status === "duplicate") && (!Number.isSafeInteger(r.version) || r.version < 1)))) {
        throw new Error("invalid push results");
      }
      const resultIds = new Set(results.map((r) => r.opId));
      if (results.length !== batch.length || resultIds.size !== batch.length || batch.some((b) => !resultIds.has(b.opId))) {
        throw new Error("incomplete or mismatched push results");
      }
      await db.transaction("rw", db.outbox, db.items, async () => {
        for (const r of results) {
          const entry = batch.find((b) => b.opId === r.opId)!;
          if (r.status === "applied" || r.status === "duplicate") {
            r.status === "applied" ? rep.pushed++ : rep.duplicates++;
            const local = await db.items.get(entry.op.itemId);
            if (local && local.version < r.version) await db.items.update(local.id, { version: r.version });
          }
          if (r.status === "conflict") { rep.conflicts++; await db.items.update(entry.op.itemId, { syncState: "conflict" }); }
          if (r.status === "rejected") { rep.rejected++; await db.items.update(entry.op.itemId, { syncState: "conflict" }); }
          await db.outbox.delete(r.opId);
        }
      });
    }
    // 2. Pull everything after our cursor. Server state wins for items with no pending local ops.
    const key = `cursor:${workspaceId}`;
    let since = ((await db.meta.get(key))?.value as number) ?? 0, more = true;
    while (more) {
      const res = await deps.fetch(`${deps.baseUrl}/api/workspaces/${workspaceId}/pull?since=${since}`, { headers: deps.headers?.() });
      if (!res.ok) throw new Error(`pull HTTP ${res.status}`);
      const page = await res.json();
      const progress = await db.transaction("rw", db.items, db.outbox, db.meta, async () => {
        // If another context advanced the durable cursor while this request was
        // in flight, discard the stale page and retry from the stored cursor.
        const storedCursor = ((await db.meta.get(key))?.value as number) ?? 0;
        if (!Number.isSafeInteger(storedCursor) || storedCursor < 0) throw new Error("invalid stored cursor");
        if (storedCursor !== since) {
          if (storedCursor < since) throw new Error("local cursor changed during sync");
          return { cursor: storedCursor, blocked: false, stale: true };
        }
        const pendingIds = new Set((await db.outbox.where("workspaceId").equals(workspaceId).toArray()).map((o) => o.op.itemId));
        // Cursor must describe only the prefix actually applied, not the whole response.
        // GC-AUD-021: an item skipped while a local edit is pending has to remain retrievable.
        let appliedCursor = since;
        for (const it of page.items) {
          const { seq, ...item } = it;
          if (!Number.isSafeInteger(seq) || seq <= appliedCursor || item.workspaceId !== workspaceId) {
            throw new Error("invalid pull page order or workspace");
          }
          if (pendingIds.has(item.id)) {
            await db.meta.put({ key, value: appliedCursor });
            return { cursor: appliedCursor, blocked: true };
          }
          const local = await db.items.get(item.id);
          if (local && local.workspaceId !== workspaceId) throw new Error("local item identity collision");
          if (!local || item.version >= local.version) {
            await db.items.put({ ...item, syncState: local?.syncState === "conflict" ? "conflict" : "synced" });
            rep.pulled++;
          }
          appliedCursor = seq;
        }
        if (page.cursor !== appliedCursor || (page.more && appliedCursor === since)) throw new Error("invalid pull cursor");
        await db.meta.put({ key, value: appliedCursor });
        return { cursor: appliedCursor, blocked: false };
      });
      since = progress.cursor; more = ("stale" in progress && progress.stale) || (!progress.blocked && page.more);
    }
  } catch (e) { rep.error = String((e as Error).message ?? e); }
  return rep;
}
