// Local persistence (IndexedDB via Dexie). Every schema change is a new version with an
// upgrade function; never edit a released version block.
import Dexie, { type EntityTable } from "dexie";
import type { Item, Op, OpResult } from "@gc/domain";

export type SyncState = "local" | "pending" | "synced" | "conflict";
// observedVersion is the last fully materialised server row, not an acknowledgement.
// A terminal response does not materialise an authoritative row. Undefined is legacy/unknown.
export type LocalItem = Item & { syncState: SyncState; observedVersion?: number; recoveryNeedsPull?: boolean };
export type OutboxEntry = { opId: string; workspaceId: string; op: Op; createdAt: string; attempts: number; lastError?: string };
// Terminal outcomes are not queued retries. Preserve exactly the submitted
// operation and server acknowledgement until an explicit recovery decision.
export type SyncRecoveryEntry = { opId: string; workspaceId: string; op: Op;
  result: Extract<OpResult, { status: "conflict" | "rejected" }>; recordedAt: string };
export type MetaEntry = { key: string; value: unknown };

export class GreenCoreDB extends Dexie {
  items!: EntityTable<LocalItem, "id">;
  outbox!: EntityTable<OutboxEntry, "opId">;
  meta!: EntityTable<MetaEntry, "key">;
  recovery!: EntityTable<SyncRecoveryEntry, "opId">;
  constructor(name = "green-core") {
    super(name);
    // v1 (released): no syncState.
    this.version(1).stores({ items: "id, workspaceId, updatedAt", outbox: "opId, createdAt", meta: "key" });
    // v2: adds syncState + compound index used by the Items perspective and the sync engine.
    this.version(2).stores({ items: "id, workspaceId, updatedAt, [workspaceId+syncState]", outbox: "opId, workspaceId, createdAt", meta: "key" })
      .upgrade(async (tx) => {
        const pending = new Set((await tx.table("outbox").toArray()).map((o: any) => o.op.itemId));
        await tx.table("items").toCollection().modify((it: any) => {
          it.syncState = pending.has(it.id) ? "pending" : it.version > 0 ? "synced" : "local";
        });
        await tx.table("outbox").toCollection().modify((o: any) => { o.workspaceId ??= o.op.workspaceId ?? "unknown"; });
      });
    // v3 adds only the terminal-outcome store; preserve all existing rows.
    this.version(3).stores({ recovery: "opId, workspaceId" });
  }
}

/** Ask the browser not to evict our data. Returns the decision so the UI can show it honestly. */
export async function requestPersistence(): Promise<"persisted" | "best-effort" | "unsupported"> {
  try {
    if (!navigator.storage?.persist) return "unsupported";
    if (await navigator.storage.persisted()) return "persisted";
    return (await navigator.storage.persist()) ? "persisted" : "best-effort";
  } catch { return "best-effort"; }
}
