// Recoverable form drafts (handbook Part 4, WP-B1 and WP-B3).
// A draft is never a committed record: it lives only in the local `drafts`
// table, is never exported, archived or synced, and reaches `items` only
// through an explicit Save (commitItemForm in repo.ts).
import type { ItemFields } from "@gc/domain";
import type { DraftFields, FormDraft, GreenCoreDB } from "./local-db.ts";
import { readDrafts, removeMatchingDraft } from "./draft-journal.ts";
import { parseUtcMinute } from "./item-time.ts";

export type { DraftFields, FormDraft };
export const EDITABLE_FIELDS = ["title", "note", "workStatus", "referenceName", "copiedFrom", "priority", "dueAt", "prerequisiteTaskIds",
  "relatedItemId", "sourceType", "verification", "observedAt", "validUntil", "locationLabel"] as const satisfies readonly (keyof ItemFields)[];
export type EditableField = typeof EDITABLE_FIELDS[number];

export const draftKey = (workspaceId: string, recordId: string) => `${workspaceId}:${recordId}`;

// One identity per tab, so a draft written elsewhere can be recognised (rule 7).
// sessionStorage keeps it across a reload of the same tab.
let tab: string | null = null;
export function tabId(): string {
  if (tab) return tab;
  try {
    tab = sessionStorage.getItem("gc-tab-id");
    if (!tab) { tab = crypto.randomUUID(); sessionStorage.setItem("gc-tab-id", tab); }
  } catch { tab ??= crypto.randomUUID(); }
  return tab;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** The fields whose value differs from the stored values. */
export function changedFields(stored: DraftFields, values: DraftFields): DraftFields {
  const out: Record<string, unknown> = {};
  for (const field of EDITABLE_FIELDS) if (Object.hasOwn(values, field) && !same(values[field], stored[field])) out[field] = values[field];
  return out as DraftFields;
}

/** Journal (never commit) the changed fields. An empty change removes the draft. */
export async function journalDraft(db: GreenCoreDB, draft: Omit<FormDraft, "savedAt" | "tabId">): Promise<void> {
  if (!draft.pointMove && !Object.keys(draft.fields).length) { await db.drafts.delete(draft.key); return; }
  await db.drafts.put({ ...draft, savedAt: new Date().toISOString(), tabId: tabId() });
}
export async function discardDraft(db: GreenCoreDB, key: string): Promise<void> { await db.drafts.delete(key); }
export function workspaceDrafts(db: GreenCoreDB, workspaceId: string): Promise<FormDraft[]> {
  return db.drafts.where("workspaceId").equals(workspaceId).toArray();
}

// ---- WP-B3: migrate the per-field localStorage journal (gc-draft-v1) ----
type Store = Parameters<typeof readDrafts>[0];
const LEGACY_FIELDS = new Set(["title", "note", "referenceName", "dueAt", "observedAt", "validUntil"]);
const TIME_FIELDS = new Set(["dueAt", "observedAt", "validUntil"]);

/**
 * Move legacy per-field drafts for live records into the drafts table, then
 * remove each old entry only after its new row is acknowledged. Unreadable or
 * unknown entries (including completed-drawing drafts) are left untouched.
 * Returns the number of legacy entries migrated.
 */
export async function migrateLegacyFieldDrafts(db: GreenCoreDB, store: Store, journalNamespace: string, workspaceId: string): Promise<number> {
  let entries;
  try { entries = readDrafts(store, journalNamespace, () => {}); } catch { return 0; }
  const prefix = "gc-draft-v1:" + journalNamespace + ":";
  const byRecord = new Map<string, { field: string; value: string; entry: typeof entries[number] }[]>();
  for (const entry of entries) {
    const [recordId, field, id, ...rest] = entry.key.slice(prefix.length).split(":");
    if (!recordId || !field || !id || rest.length || !LEGACY_FIELDS.has(field)) continue;
    byRecord.set(recordId, [...byRecord.get(recordId) ?? [], { field, value: entry.value, entry }]);
  }
  let migrated = 0;
  for (const [recordId, parts] of byRecord) {
    const item = await db.items.get(recordId);
    if (!item || item.deleted || item.workspaceId !== workspaceId) continue;
    const fields: Record<string, unknown> = {}, base: Record<string, unknown> = {}, accepted: typeof parts = [];
    for (const part of parts) {
      const { field, value } = part;
      let next: unknown = value;
      if (TIME_FIELDS.has(field)) { try { next = parseUtcMinute(value); } catch { continue; } } // keep unparseable text in the old journal
      if (field === "referenceName" || field === "copiedFrom") next = value.trim() || null;
      fields[field] = next; base[field] = (item as Record<string, unknown>)[field] ?? null; accepted.push(part);
    }
    if (!accepted.length) continue;
    const key = draftKey(workspaceId, recordId);
    await db.transaction("rw", db.drafts, async () => {
      const existing = await db.drafts.get(key);
      const draft: FormDraft = existing
        ? { ...existing, fields: { ...fields, ...existing.fields }, base: { ...base, ...existing.base } }
        : { key, workspaceId, recordId, isNew: false, kind: item.kind, baseUpdatedAt: item.updatedAt, base, fields, savedAt: new Date().toISOString(), tabId: tabId() };
      draft.fields = changedFields(draft.base, draft.fields);
      if (Object.keys(draft.fields).length) await db.drafts.put(draft);
    });
    for (const { entry } of accepted) { try { removeMatchingDraft(store, entry); migrated++; } catch { /* keep the old entry */ } }
  }
  return migrated;
}
