// The background map the person last chose on purpose, kept on this device.
// With no choice yet, the full online map is used whenever there is a
// connection; without one the verified offline map is used. An explicit
// offline choice is kept even when online.
import type { MapMode } from "./map-sources.ts";
export const MAP_PREFERENCE_KEY = "gc-map-mode-v1";
type Store = Pick<Storage, "getItem" | "setItem">;
const MODES: readonly MapMode[] = ["local", "topo", "topograatone", "satellite"];
export function readMapPreference(storage: Store): MapMode | null {
  try { const value = storage.getItem(MAP_PREFERENCE_KEY); return MODES.includes(value as MapMode) ? value as MapMode : null; }
  catch { return null; }
}
export function saveMapPreference(storage: Store, mode: MapMode): void {
  try { storage.setItem(MAP_PREFERENCE_KEY, mode); } catch { /* this session still works */ }
}
/** The map to show now. Exercise workspaces never use an online map. */
export function preferredMapMode(preference: MapMode | null, online: boolean, exercise: boolean, onlineByDefault = true, satellite = true): MapMode {
  if (exercise || !online) return "local";
  if (preference === "satellite" && !satellite) return "topo";
  return preference ?? (onlineByDefault ? "topo" : "local");
}
