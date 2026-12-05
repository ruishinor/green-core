// Which map this page shows: the person's own map (personal, on this device only) or one group's
// shared map. Chosen once per page load from the address (`?gc-group=<id>`) and confirmed against
// the signed-in account before anything group-related is opened. Switching reloads the page, so no
// item, draft, journal or pending write can follow from one map into the other.
import type { GroupIcon } from "@gc/domain";

export interface GroupContext {
  id: string;           // the shared workspace
  name: string;
  icon: GroupIcon;
  role: string;         // owner | coordinator | member | viewer
  accountId: string;    // the signed-in account that owns the local cache
  generation?: string;  // the membership the server reported (GC-ADR-005 A21)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** The group asked for in the address, or null. Two different values, or an invalid one, mean none. */
export function groupFromUrl(search: string): string | null {
  const values = [...new Set(new URLSearchParams(search).getAll("gc-group"))];
  return values.length === 1 && UUID.test(values[0]!) ? values[0]!.toLowerCase() : null;
}

/** The address of the same page showing one group's map, or the person's own map (null). */
export function groupUrl(href: string, id: string | null): string {
  const url = new URL(href);
  url.searchParams.delete("gc-group");
  if (id) url.searchParams.set("gc-group", id);
  return url.href;
}

let current: GroupContext | null = null;
/** Set once by main.tsx before the application module is loaded. */
export function enterGroup(ctx: GroupContext) { current = Object.freeze({ ...ctx }); }
export function activeGroup(): GroupContext | null { return current; }
export const canEditGroup = (role: string) => role === "owner" || role === "coordinator" || role === "member";

const NOTICE = "gc-group-notice";
/** A short message for the next page (for example after leaving a group's map). */
export function leaveNotice(message: string) { try { sessionStorage.setItem(NOTICE, message); } catch { /* best effort */ } }
export function takeNotice(): string | null {
  try { const v = sessionStorage.getItem(NOTICE); sessionStorage.removeItem(NOTICE); return v; } catch { return null; }
}
