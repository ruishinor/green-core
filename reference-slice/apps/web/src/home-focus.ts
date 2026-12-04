// The person's chosen home view ("primært fokus"), kept only on this device.
// The map's Home button and the first view go there.
export const HOME_FOCUS_KEY = "gc-home-focus-v1";
export type HomeFocus = { lon: number; lat: number; zoom: number; label: string };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export function validHomeFocus(value: unknown): value is HomeFocus {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.lon === "number" && typeof v.lat === "number" && typeof v.zoom === "number" && typeof v.label === "string"
    && Number.isFinite(v.lon) && Number.isFinite(v.lat) && Math.abs(v.lon) <= 180 && Math.abs(v.lat) <= 85.051129
    && v.zoom >= 2 && v.zoom <= 18 && v.label.length > 0 && v.label.length <= 200;
}
export function readHomeFocus(storage: Store): HomeFocus | null {
  try { const parsed: unknown = JSON.parse(storage.getItem(HOME_FOCUS_KEY) ?? "null"); return validHomeFocus(parsed) ? parsed : null; }
  catch { return null; }
}
export function saveHomeFocus(storage: Store, focus: HomeFocus | null): boolean {
  try {
    if (focus === null) storage.removeItem(HOME_FOCUS_KEY);
    else if (validHomeFocus(focus)) storage.setItem(HOME_FOCUS_KEY, JSON.stringify(focus));
    else return false;
    return true;
  } catch { return false; }
}
