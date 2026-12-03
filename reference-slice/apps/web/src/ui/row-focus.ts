// Focus restoration after a row disappears (GC-UX-303, N-2).
// Rows mark their main button with data-item-row; perspective panels carry data-perspective.
const panel = (view: string) => document.querySelector<HTMLElement>(`[data-perspective="${CSS.escape(view)}"]`);
const rows = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>("[data-item-row]")];

/** The row to focus once `id` is gone: the next row, else the previous one, else none. */
export function rowAfterDeletion(view: string, id: string): string | null {
  const root = panel(view);
  if (!root) return null;
  const ids = rows(root).map(el => el.dataset.itemRow!).filter((value, index, all) => all.indexOf(value) === index);
  const at = ids.indexOf(id);
  if (at < 0) return null;
  return ids[at + 1] ?? ids[at - 1] ?? null;
}

/** Focus that row's main button, or the perspective heading when no row remains. */
export function focusRowOrHeading(view: string, id: string | null): void {
  const root = panel(view);
  if (!root) return;
  const row = id ? root.querySelector<HTMLElement>(`[data-item-row="${CSS.escape(id)}"]`) : null;
  if (row) { row.focus(); return; }
  const heading = root.querySelector<HTMLElement>("h2");
  if (!heading) return;
  if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
  heading.focus();
}
