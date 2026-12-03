// Stable display order for every list (GC-UX-302, handbook Part 5 "Persistent ordering").
// IndexedDB returns rows by index value then primary key (a random UUID), so an
// unsorted read reorders the user's lists on every reload. Every list therefore
// sorts with compareItems: manual order first (sortKey, when present), then
// creation time, then id as a stable tie-break.
export type Orderable = { id: string; createdAt: string; sortKey?: string | null };

export function compareItems(a: Orderable, b: Orderable): number {
  const ak = a.sortKey ?? null, bk = b.sortKey ?? null;
  if (ak && bk && ak !== bk) return ak < bk ? -1 : 1;
  if (!!ak !== !!bk) return ak ? -1 : 1;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id === b.id ? 0 : a.id < b.id ? -1 : 1;
}

/** A new sorted copy; never mutates the input. */
export function sortItems<T extends Orderable>(rows: readonly T[]): T[] {
  return [...rows].sort(compareItems);
}

/** Replace rows with the same id and insert new ones where compareItems puts them. */
export function upsertSorted<T extends Orderable>(rows: readonly T[], incoming: readonly T[]): T[] {
  const ids = new Set(incoming.map(row => row.id));
  return sortItems([...rows.filter(row => !ids.has(row.id)), ...incoming]);
}

/** True when rows are already in compareItems order (cheap check before re-sorting). */
export function isSorted(rows: readonly Orderable[]): boolean {
  for (let i = 1; i < rows.length; i++) if (compareItems(rows[i - 1]!, rows[i]!) > 0) return false;
  return true;
}
