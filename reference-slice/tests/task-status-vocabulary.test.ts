import { describe, it, expect } from "vitest";
import { nb, en } from "../apps/web/src/i18n.ts";
import { statusGroup, matchesStatusFilter, statusCounts, STATUS_FILTERS } from "../apps/web/src/task-status.ts";
// GC-UX-306: one task-status vocabulary across row, editor, filters and overview (terminology register).
const approved = { nb: { open: "Ikke gjort", in_progress: "Påbegynt", done: "Gjort", cancelled: "Avbrutt" },
  en: { open: "Not done", in_progress: "Started", done: "Done", cancelled: "Cancelled" } } as const;
describe("task status vocabulary", () => {
  for (const [lang, cat] of [["nb", nb], ["en", en]] as const) it(`${lang}: row and editor labels come from one vocabulary`, () => {
    for (const status of ["open", "in_progress", "done", "cancelled"] as const) {
      expect(cat.workStatuses[status]).toBe(approved[lang][status]);
      expect(cat.taskCycleLabels[status]).toBe(cat.workStatuses[status]);
    }
    expect(cat.overviewOpenCount).toBe(approved[lang].open);
    expect(cat.overviewProgressCount).toBe(approved[lang].in_progress);
    const rejected = lang === "nb" ? /^(Åpen|Ferdig|Pågår)$/ : /^(Open|In progress|Finished)$/;
    for (const label of [...Object.values(cat.workStatuses), ...Object.values(cat.taskCycleLabels)]) expect(label).not.toMatch(rejected);
  });
  it("groups stored statuses without rewriting them", () => {
    expect(["none", "open", "in_progress", "done", "cancelled"].map(s => statusGroup(s as any))).toEqual(["open", "open", "open", "done", "cancelled"]);
    expect(STATUS_FILTERS).toEqual(["open", "done", "cancelled"]);
    expect(matchesStatusFilter("in_progress", "open")).toBe(true);
    expect(matchesStatusFilter("in_progress", "done")).toBe(false);
    expect(matchesStatusFilter("cancelled", "all")).toBe(true);
    expect(statusCounts([{ workStatus: "open" }, { workStatus: "in_progress" }, { workStatus: "done" }, { workStatus: "cancelled" }]))
      .toEqual({ open: 2, started: 1, done: 1, cancelled: 1 });
  });
  it("overview counts say not done and mention started only when present", () => {
    expect(nb.briefCounts(3, 2, 0)).toBe("3 elementer · Oppgaver: 2 ikke gjort");
    expect(nb.briefCounts(3, 2, 1)).toBe("3 elementer · Oppgaver: 2 ikke gjort, 1 påbegynt");
    expect(en.briefCounts(1, 1, 1)).toBe("1 item · Tasks: 1 not done, 1 started");
  });
});
