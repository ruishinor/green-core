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

// A collection (notably Plan) may materialize its row in a later internal
// commit. Wait for the actual, connected focus target instead of counting
// frames or assuming the parent render means the collection is mounted.
// Stop when the person starts another interaction; never reclaim their focus.
export function focusSavedRowWhenRendered(view: string, id: string, done: () => void): () => void {
  const root = panel(view);
  if (!root) { done(); return () => {}; }
  const selector = `[data-item-row="${CSS.escape(id)}"]`;
  let stopped = false;
  const cleanup = () => {
    if (stopped) return;
    stopped = true;
    observer.disconnect();
    document.removeEventListener("pointerdown", finish, true);
    document.removeEventListener("keydown", finish, true);
  };
  const finish = () => { cleanup(); done(); };
  const tryFocus = () => {
    if (stopped) return;
    if (!root.isConnected) { finish(); return; }
    const row = root.querySelector<HTMLElement>(selector);
    if (!row || !row.getClientRects().length || row.closest("[inert]")) return;
    row.focus();
    if (document.activeElement === row) finish();
  };
  const observer = new MutationObserver(tryFocus);
  observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-item-row", "tabindex", "disabled", "aria-hidden", "inert", "hidden"] });
  document.addEventListener("pointerdown", finish, true);
  document.addEventListener("keydown", finish, true);
  tryFocus();
  return cleanup;
}
