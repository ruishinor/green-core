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
// v4: one uncommitted form draft per record being edited (handbook Part 4, WP-B1).
// Local only: never exported, archived or synced. Exports read `items` only.
export type DraftFields = Partial<Pick<Item, "title" | "note" | "workStatus" | "referenceName" | "copiedFrom" | "priority" | "dueAt" |
  "prerequisiteTaskIds" | "relatedItemId" | "sourceType" | "verification" | "observedAt" | "validUntil" | "locationLabel">>;
export type FormDraft = {
  key: string;                  // `${workspaceId}:${recordId}`
  workspaceId: string;
  recordId: string;             // a new record's identity is allocated when the form opens
  isNew: boolean;               // true until the first Save creates the record
  kind: Item["kind"];
  baseUpdatedAt: string | null; // the stored record's updatedAt when editing began
  base: DraftFields;            // stored values of the changed fields when editing began
  fields: DraftFields;          // only the fields the person changed
  // Keep the proposed address with its point. Older readers can only
  // restore the original point's words from fields.locationLabel.
  pointMove?: { position: [number, number]; label: string;
    from?: { position: number[]; label: string | null } };
  savedAt: string;
  tabId: string;
};

// v5: personal templates (handbook Part 5, WP-C4, owner decision O-4). User content:
// included in the personal archive. Private place and contact links never live here.
export type TemplateEntry = {
  entryId: string;
  kind: "task" | "note" | "point" | "line" | "area";
  title: string; note: string;
  geometry?: Item["geometry"];   // only when the person ticked "Include map location"
  style?: Item["style"];
  privateRef?: string;           // PreparednessDB.templateLinks id (a place); never the place itself
  contactRefs?: string[];        // PreparednessDB.templateLinks ids (contacts) for "Who to contact"
};
export type PersonalTemplate = {
  id: string; name: string; version: number; entries: TemplateEntry[];
  createdAt: string; updatedAt: string; origin: "user" | "imported";
};

export class GreenCoreDB extends Dexie {
  items!: EntityTable<LocalItem, "id">;
  outbox!: EntityTable<OutboxEntry, "opId">;
  meta!: EntityTable<MetaEntry, "key">;
  recovery!: EntityTable<SyncRecoveryEntry, "opId">;
  drafts!: EntityTable<FormDraft, "key">;
  templates!: EntityTable<PersonalTemplate, "id">;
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
    // v4 adds only the local form-draft store; existing rows are untouched.
    this.version(4).stores({ drafts: "key, workspaceId, recordId" });
    // v5 adds only the personal template store; existing rows are untouched.
    this.version(5).stores({ templates: "id" });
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
