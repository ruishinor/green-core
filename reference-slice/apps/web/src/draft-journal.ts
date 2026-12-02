// Separate records per editing instance avoid silently overwriting another tab's draft.
// Local browser persistence only; this is not a shared-workspace or cross-device protocol.
const PREFIX = "gc-draft-v1:";
export type JournalEntry = { key: string; value: string; raw: string };
type Store = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;
const prefix = (scope: string) => PREFIX + scope + ":";
export function matchesDraftScope(key: string, scope: string): boolean { return key.startsWith(prefix(scope)); }
export function writeDraft(store: Store, scope: string, id: string, value: string): JournalEntry {
  const key = prefix(scope) + id;
  const raw = JSON.stringify({ value, revision: crypto.randomUUID() });
  store.setItem(key, raw);
  if (store.getItem(key) !== raw) throw new Error("draft acknowledgement failed");
  return { key, value, raw };
}
export function readDrafts(store: Store, scope: string, onUnreadable?: () => void): JournalEntry[] {
  const entries: JournalEntry[] = [];
  let count: number;
  try { count = store.length; }
  catch (error) {
    if (!onUnreadable) throw error;
    onUnreadable();
    return entries;
  }
  for (let i = 0; i < count; i++) {
    try {
      const key = store.key(i);
      if (!key || !matchesDraftScope(key, scope)) continue;
      const raw = store.getItem(key);
      if (raw === null) continue;
      const parsed = JSON.parse(raw);
      if (typeof parsed?.value !== "string" || typeof parsed?.revision !== "string") throw new Error("invalid draft journal");
      entries.push({ key, value: parsed.value, raw });
    } catch (error) {
      // Preserve unreadable bytes and continue past individual read failures only when the
      // caller can disclose the partial recovery result.
      if (!onUnreadable) throw error;
      onUnreadable();
    }
  }
  return entries;
}
export function removeMatchingDraft(store: Store, entry: JournalEntry): void {
  if (store.getItem(entry.key) === entry.raw) store.removeItem(entry.key);
}
