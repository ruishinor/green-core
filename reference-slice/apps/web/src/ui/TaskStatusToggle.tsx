// C-04 TaskStatusToggle (handbook Part 3, owner decision O-1).
// One action: Not done ↔ Done; a cancelled task is reopened. It is a button,
// not a checkbox, because a checkbox cannot honestly represent Cancelled.
import { Button } from "react-aria-components";
import type { WorkStatus } from "../task-status.ts";
import { statusGroup } from "../task-status.ts";
import { t } from "../i18n.ts";

export function TaskStatusToggle({ status, title, busy, onToggle, describedBy }: {
  status: WorkStatus; title: string; busy: boolean; onToggle: () => void; describedBy?: string;
}) {
  const group = statusGroup(status);
  const label = group === "done" ? t.markNotDone(title) : group === "cancelled" ? t.reopenNamed(title) : t.markDone(title);
  // The status word sits beside the square, so colour is never the only cue
  // and the button's name stays the action (WCAG 1.4.1, 2.5.3).
  return <span className="task-status" data-task-status={status}>
    <Button className="task-status-toggle" aria-label={label} aria-describedby={describedBy} onPress={() => { if (!busy) onToggle(); }}>
      <span className="task-status-mark" aria-hidden="true">{status === "done" ? "✓" : status === "cancelled" ? "×" : status === "in_progress" ? "•" : ""}</span>
    </Button>
    <span className="task-status-text">{t.taskCycleLabels[status]}</span>
  </span>;
}
