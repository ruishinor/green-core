/**
 * A click on a menu button never chooses an item in the menu it opens.
 *
 * React Aria opens a menu when a mouse button goes down on its trigger and, to allow "press, drag to an item,
 * release" (as native menus do), chooses the item under the pointer when the button is released. If the menu
 * is drawn under the pointer before that release, an ordinary click opens the menu and at once chooses
 * whatever item lies there. Seen in WebKit on the map's Add menu: a click on "Legg til" started a note
 * drawing (mobile-webkit CI, December 2026).
 *
 * While the press that opened a menu is held and the pointer has not moved away from where it went down,
 * the menu does not take pointer input (styles.css: `html[data-menu-press]`). Moving more than a few pixels
 * hands the menu back to the pointer, so press-drag-release still chooses an item; keyboard and touch are
 * unaffected (touch opens menus on release).
 */
const SLOP = 8;

export function installMenuPressGuard(doc: Document = document) {
  const root = doc.documentElement;
  let press: { id: number; x: number; y: number } | null = null;
  const clear = () => { press = null; delete root.dataset.menuPress; };
  doc.addEventListener("pointerdown", e => {
    clear();
    const trigger = e.target instanceof Element ? e.target.closest('[aria-haspopup="true"], [aria-haspopup="menu"]') : null;
    if (!trigger || e.pointerType === "touch") return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY };
    root.dataset.menuPress = "";
  }, true);
  doc.addEventListener("pointermove", e => {
    if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP) clear();
  }, true);
  // The release is hit-tested with the menu still out of reach; it takes input again right after.
  const end = (e: PointerEvent) => { if (press && e.pointerId === press.id) setTimeout(clear, 0); };
  doc.addEventListener("pointerup", end, true);
  doc.addEventListener("pointercancel", end, true);
}
