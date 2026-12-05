import { isExerciseDatabase } from "./workspace-mode.ts";
// Client half of the op-log protocol. Safe to call repeatedly; safe to interrupt at any point.
import { PushResponse, PullResponse, PERSONAL_WORKSPACE_ID } from "@gc/domain";
import type { GreenCoreDB, SyncRecoveryEntry } from "./local-db.ts";
import { AccountGreenCoreDB } from "./account-db.ts";

export interface SyncDeps { baseUrl: string; fetch: typeof fetch; headers?: () => Record<string, string> }
// Scope the request to the identity that owns the cache, not whichever
// account happens to have the browser cookie when the request is sent.
function requestHeaders(db: GreenCoreDB, deps: SyncDeps, generation: string): Record<string, string> {
  const supplied = deps.headers?.() ?? {};
  const headers = Object.fromEntries(Object.entries(supplied).filter(([key]) => {
    const k = key.toLowerCase();
    return k !== "x-gc-member-generation" && !(db instanceof AccountGreenCoreDB && k === "x-gc-account-id");
  }));
  // The membership this cache belongs to (group-cache.ts adoptGeneration), always from the cache itself,
  // never from the caller. The server refuses (412) a request made for an earlier membership of the same
  // person and (428) one that names none.
  return { ...headers, ...(db instanceof AccountGreenCoreDB ? { "x-gc-account-id": db.accountId } : {}), "x-gc-member-generation": generation };
}
/** Raised before anything is sent when this cache cannot say which membership its changes belong to. */
export const UNKNOWN_MEMBERSHIP = "membership generation unknown";
/** How long a queued deletion stays on this device so Undo can still take it back (GC-ADR-005 A22).
 * Enforced here, for every caller of syncOnce (the group's map, sending shares later, other tabs). */
export const DELETE_HOLD_MS = 11_000;
const held = (entry: { op: { type: string }; attempts: number; createdAt: string }, now: number) =>
  entry.op.type === "delete" && entry.attempts === 0 && now - Date.parse(entry.createdAt) < DELETE_HOLD_MS;
export interface SyncReport { pushed: number; duplicates: number; conflicts: number; rejected: number; pulled: number; error?: string; held?: number }

// Prevent overlapping runs for the same local database and workspace in one JS realm.
// Web Locks also coordinate separate tabs where supported. Never return another
// caller's report or reuse its credentials. Cross-device causality is a separate gate.
const active = new Set<string>();
const busyReport = (): SyncReport => ({ pushed: 0, duplicates: 0, conflicts: 0, rejected: 0, pulled: 0, error: "sync already in progress" });
export async function syncOnce(db: GreenCoreDB, workspaceId: string, deps: SyncDeps): Promise<SyncReport> {
  if (isExerciseDatabase(db.name)) return { ...busyReport(), error: "exercise workspace is local only" };
  // The personal archive is local-only by contract. Do not even resolve credentials
  // or mark its queued operations attempted for a network request.
  if (workspaceId === PERSONAL_WORKSPACE_ID) return { ...busyReport(), error: "personal workspace is local only" };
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

// Push batches are bounded by count and by encoded size, so a queue of large
// notes or detailed areas stays well under the server's request limit
// (GC-ADR-003). Order is preserved: a batch is always a prefix of the queue,
// and the first entry is always sent, so one large edit cannot stall the rest.
export const PUSH_BATCH_MAX_OPS = 200;
export const PUSH_BATCH_MAX_BYTES = 2 * 1024 * 1024;
// UTF-8 length without TextEncoder, so the module also loads in the
// dependency-light probe sandbox (scripts/intake-probes.cjs).
function utf8Length(text: string): number {
  let n = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c < 0x80) n += 1;
    else if (c < 0x800) n += 2;
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < text.length && (text.charCodeAt(i + 1) & 0xfc00) === 0xdc00) { n += 4; i++; }
    else n += 3;
  }
  return n;
}
export function pushBatch<T extends { op: unknown }>(ordered: T[], maxOps = PUSH_BATCH_MAX_OPS, maxBytes = PUSH_BATCH_MAX_BYTES): T[] {
  const out: T[] = [];
  let bytes = 0;
  for (const entry of ordered) {
    if (out.length >= maxOps) break;
    const size = utf8Length(JSON.stringify(entry.op)) + 1;
    if (out.length && bytes + size > maxBytes) break;
    out.push(entry);
    bytes += size;
  }
  return out;
}

// A missing cursor means a fresh read; a present corrupt cursor does not.
async function readPullCursor(db: GreenCoreDB, key: string): Promise<number> {
  const entry = await db.meta.get(key);
  const value = entry ? entry.value : 0;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw new Error("invalid stored cursor");
  return value;
}

async function syncUnlocked(db: GreenCoreDB, workspaceId: string, deps: SyncDeps): Promise<SyncReport> {
  const rep: SyncReport = { pushed: 0, duplicates: 0, conflicts: 0, rejected: 0, pulled: 0 };
  try {
    const key = `cursor:${workspaceId}`;
    // Fail closed before changing queued attempts or contacting the server.
    await readPullCursor(db, key);
    // Fail closed (GC-PROD-02): without the membership this copy belongs to, nothing is sent or marked
    // attempted, so queued changes from an unknown membership can never be accepted under the current one.
    const generationValue = (await db.meta.get("membership:" + workspaceId))?.value;
    if (typeof generationValue !== "string" || !/^[0-9]{1,19}$/.test(generationValue)) throw new Error(UNKNOWN_MEMBERSHIP);
    const generation = generationValue;
    // 1. Push in creation order. Entries stay in the outbox until the server has answered.
    // Read-and-mark is ONE transaction. repo.ts merges new edits into entries with attempts === 0;
    // if reading and marking were separate, an edit merged in between would be overwritten by the
    // bulkPut below and silently lost (latent race found in code review, Volume 07 §race-1).
    const batch = await db.transaction("rw", db.outbox, async () => {
      // Older personal archives can contain equal timestamps. At a tie, a
      // create must precede patches and tombstones. The relative order of
      // indistinguishable legacy patches cannot be reconstructed.
      const rank = { create: 0, patch: 1, delete: 2 } as const;
      const ordered = (await db.outbox.where("workspaceId").equals(workspaceId).sortBy("createdAt"))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || rank[a.op.type] - rank[b.op.type]);
      // A deletion still inside its Undo window, and everything queued after it, waits (order is kept).
      const now = Date.now(), stop = ordered.findIndex(e => held(e, now));
      if (stop >= 0) rep.held = ordered.length - stop;
      const b = pushBatch(stop >= 0 ? ordered.slice(0, stop) : ordered)
        .map((e) => ({ ...e, attempts: e.attempts + 1 }));
      await db.outbox.bulkPut(b);
      return b;
    });
    if (batch.length) {
      const res = await deps.fetch(`${deps.baseUrl}/api/workspaces/${workspaceId}/push`, {
        method: "POST", cache: "no-store", headers: { "content-type": "application/json", ...requestHeaders(db, deps, generation) },
        body: JSON.stringify({ ops: batch.map((b) => b.op) }) });
      if (!res.ok) throw new Error(`push HTTP ${res.status}`);
      const parsed = PushResponse.safeParse(await res.json());
      if (!parsed.success) throw new Error("invalid push results");
      const { results } = parsed.data;
      const resultIds = new Set(results.map((r) => r.opId));
      if (results.length !== batch.length || resultIds.size !== batch.length || batch.some((b) => !resultIds.has(b.opId))) {
        throw new Error("incomplete or mismatched push results");
      }
      const committed = await db.transaction("rw", db.outbox, db.items, db.recovery, db.meta, async () => {
        const counts = { pushed: 0, duplicates: 0, conflicts: 0, rejected: 0 };
        for (const r of results) {
          const entry = batch.find((b) => b.opId === r.opId)!;
          const queued = await db.outbox.get(r.opId);
          // Another context may already have committed this acknowledgement.
          if (!queued) continue;
          if (queued.workspaceId !== workspaceId || queued.op.itemId !== entry.op.itemId)
            throw new Error("local operation identity collision");
          const local = await db.items.get(entry.op.itemId);
          if (local && local.workspaceId !== workspaceId) throw new Error("local item identity collision");
          if (r.status === "applied" || r.status === "duplicate") {
            r.status === "applied" ? counts.pushed++ : counts.duplicates++;
            if (local && local.version < r.version) await db.items.update(local.id, { version: r.version });
          } else {
            // A later pull may replace the item's fields. Preserve the exact
            // submitted intent and outcome before removing it from the queue.
            // add() refuses an unexpected existing op identity; the transaction
            // then retains the outbox entry rather than overwriting evidence.
            await db.recovery.add({ opId: r.opId, workspaceId, op: entry.op,
              result: r, recordedAt: new Date().toISOString() });
            r.status === "conflict" ? counts.conflicts++ : counts.rejected++;
            if (local) await db.items.update(local.id, { syncState: "conflict", recoveryNeedsPull: true });
          }
          await db.outbox.delete(r.opId);
        }
        // A rejected edit can leave the authoritative item unchanged, already
        // behind the cursor. Re-read it on the next pull; preserve rejected
        // intention in the recovery ledger, not as an apparent server field.
        if (counts.conflicts || counts.rejected)
          await db.meta.put({ key: `cursor:${workspaceId}`, value: 0 });
        return counts;
      });
      // Only report acknowledgements that committed locally.
      rep.pushed += committed.pushed;
      rep.duplicates += committed.duplicates;
      rep.conflicts += committed.conflicts;
      rep.rejected += committed.rejected;
    }
    // 2. Pull everything after our cursor. Server state wins for items with no pending local ops.
    let since = await readPullCursor(db, key), more = true;
    while (more) {
      const res = await deps.fetch(`${deps.baseUrl}/api/workspaces/${workspaceId}/pull?since=${since}`, { cache: "no-store", headers: requestHeaders(db, deps, generation) });
      if (!res.ok) throw new Error(`pull HTTP ${res.status}`);
      // Validate the entire response before touching IndexedDB, even if a local
      // pending operation would block processing of an earlier row.
      const parsed = PullResponse.safeParse(await res.json());
      if (!parsed.success) throw new Error("invalid pull response");
      const page = parsed.data;
      let expectedCursor = since;
      const itemIds = new Set<string>();
      for (const item of page.items) {
        // The server returns current rows, not repeated history entries. A page
        // with two versions of the same UUID is invalid even with distinct seqs.
        const identity = item.id.toLowerCase();
        if (itemIds.has(identity)) throw new Error("duplicate pull item identity");
        itemIds.add(identity);
        if (item.seq <= expectedCursor || item.workspaceId !== workspaceId) {
          throw new Error("invalid pull page order or workspace");
        }
        expectedCursor = item.seq;
      }
      if (page.cursor !== expectedCursor || (page.more && expectedCursor === since)) throw new Error("invalid pull cursor");
      const progress = await db.transaction("rw", db.items, db.outbox, db.meta, async () => {
        // If another context advanced the durable cursor while this request was
        // in flight, discard the stale page and retry from the stored cursor.
        const storedCursor = await readPullCursor(db, key);
        if (storedCursor !== since) {
          if (storedCursor < since) throw new Error("local cursor changed during sync");
          return { cursor: storedCursor, blocked: false, stale: true, pulled: 0 };
        }
        const pendingIds = new Set((await db.outbox.where("workspaceId").equals(workspaceId).toArray()).map((o) => o.op.itemId));
        // Cursor must describe only the prefix actually applied, not the whole response.
        // GC-AUD-021: an item skipped while a local edit is pending has to remain retrievable.
        let appliedCursor = since, pulled = 0;
        for (const it of page.items) {
          const { seq, ...item } = it;
          if (pendingIds.has(item.id)) {
            await db.meta.put({ key, value: appliedCursor });
            return { cursor: appliedCursor, blocked: true, pulled };
          }
          const local = await db.items.get(item.id);
          if (local && local.workspaceId !== workspaceId) throw new Error("local item identity collision");
          if (!local || item.version >= local.version) {
            await db.items.put({ ...item, ...(workspaceId === PERSONAL_WORKSPACE_ID ? {} : { observedVersion: item.version }),
              ...(local?.syncState === "conflict" || local?.recoveryNeedsPull !== undefined ? { recoveryNeedsPull: false } : {}),
              syncState: local?.syncState === "conflict" ? "conflict" : "synced" });
            pulled++;
          }
          appliedCursor = seq;
        }
        await db.meta.put({ key, value: appliedCursor });
        return { cursor: appliedCursor, blocked: false, pulled };
      });
      rep.pulled += progress.pulled;
      since = progress.cursor; more = ("stale" in progress && progress.stale) || (!progress.blocked && page.more);
    }
    // The last moment this device had everything the group had (shown as "Sist oppdatert").
    await db.meta.put({ key: `synced-at:${workspaceId}`, value: new Date().toISOString() });
  } catch (e) { rep.error = String((e as Error).message ?? e); }
  return rep;
}
/** When this device last completed an update of the group's map, or null. */
export async function lastSynced(db: GreenCoreDB, workspaceId: string): Promise<string | null> {
  const v = (await db.meta.get(`synced-at:${workspaceId}`))?.value;
  return typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null;
}

/** Local recovery records are workspace-scoped and never automatically replayed. */
export async function listSyncRecovery(db: GreenCoreDB, workspaceId: string): Promise<SyncRecoveryEntry[]> {
  return db.recovery.where("workspaceId").equals(workspaceId).toArray();
}
