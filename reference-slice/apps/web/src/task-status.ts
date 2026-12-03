// One task-status vocabulary (GC-UX-306, handbook Part 5 "Domain mapping").
// Stored values are never rewritten: in_progress stays in_progress and is shown
// as Not done plus a "Started" tag. Filters and counts group by what a person sees.
import type { ItemFields } from "@gc/domain";
export type WorkStatus = ItemFields["workStatus"];
export type StatusGroup = "open" | "done" | "cancelled";
export const STATUS_FILTERS: readonly StatusGroup[] = ["open", "done", "cancelled"];

/** What a person sees for a stored task status; "none" on a task is not done. */
export function statusGroup(status: WorkStatus): StatusGroup {
  return status === "done" ? "done" : status === "cancelled" ? "cancelled" : "open";
}
export function matchesStatusFilter(status: WorkStatus, filter: "all" | StatusGroup): boolean {
  return filter === "all" || statusGroup(status) === filter;
}
/** Not done (includes Started), Started (subset, shown only when > 0), Done, Cancelled. */
export function statusCounts(tasks: readonly { workStatus: WorkStatus }[]) {
  const counts = { open: 0, started: 0, done: 0, cancelled: 0 };
  for (const task of tasks) {
    counts[statusGroup(task.workStatus)]++;
    if (task.workStatus === "in_progress") counts.started++;
  }
  return counts;
}

/**
 * The square's one action (owner decision O-1): Not done ↔ Done.
 * Started counts as not done; a cancelled task is reopened. Cancel is set only
 * from the row menu or the editor, never by tapping through.
 */
export function toggledStatus(status: WorkStatus): WorkStatus {
  return status === "done" || status === "cancelled" ? "open" : "done";
}
