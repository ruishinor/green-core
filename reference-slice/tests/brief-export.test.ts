import { describe, it, expect } from "vitest";
import { newItemFields, type Item } from "@gc/domain";
import { setLanguage, getLanguage } from "../apps/web/src/i18n.ts";
import { parseTypedCoordinates } from "../apps/web/src/route-planning.ts";
import { pointReadback } from "../apps/web/src/location-readback.ts";
import { toBriefText,toBriefHtml } from "../apps/web/src/brief-export.ts";

const stamp = "2026-12-02T10:00:00.000Z";
const record = (fields: Partial<Item> = {}): Item => ({
  ...newItemFields("task", null), id: "00000000-0000-4000-8000-000000000002",
  workspaceId: "00000000-0000-4000-8000-000000000001", version: 0, deleted: false,
  createdBy: "local-user", createdAt: stamp, updatedBy: "local-user", updatedAt: stamp,
  ...fields,
});
describe("portable brief", () => {
  it("attributes only the last edit by the current actor in this workspace, in text and HTML", () => {
    const before = getLanguage();
    const scope = { workspaceId: "00000000-0000-4000-8000-000000000003", actor: "account-current" };
    const other = record({ workspaceId: scope.workspaceId, createdBy: scope.actor, updatedBy: "account-other",
      title: "Gate A", referenceName: "Crew B" });
    const mine = record({ workspaceId: scope.workspaceId, createdBy: other.updatedBy, updatedBy: scope.actor,
      title: "Gate B", id: "00000000-0000-4000-8000-000000000004" });
    try {
      for (const lang of ["nb", "en"] as const) {
        setLanguage(lang);
        const credit = lang === "nb" ? "Endret av: Meg" : "Edited by: Me";
        const updated = (lang === "nb" ? "Sist endret: " : "Last updated: ") + stamp;
        for (const out of [toBriefText([other, mine], stamp, "Team", scope),
          toBriefHtml([other, mine], stamp, undefined, "Team", scope)]) {
          const [first, second] = out.split("\n  Gate B\n");
          expect(first).toContain("Crew B");
          expect(first).toContain(updated);
          expect(first).not.toContain(credit);
          expect(second).toContain(credit);
          expect(out).not.toContain(scope.actor);
          expect(out).not.toContain(other.updatedBy);
        }
        expect(toBriefText([mine], stamp)).not.toContain(credit);
        expect(toBriefText([mine], stamp, "Elsewhere", { ...scope, workspaceId: "other-group" })).not.toContain(credit);
        expect(toBriefText([record()], stamp)).toContain(credit);
      }
    } finally { setLanguage(before); }
  });
  it("uses committed record semantics, coordinates, status and dates, excluding tombstones", () => {
    const out = toBriefText([
      record({ title: "Møteplass", note: "Æ ø å\nOppgavestatus: forfalsket overskrift",
        geometry: { type: "Point", coordinates: [11.05, 59.95] }, sourceType: "plan",
        verification: "unverified", workStatus: "in_progress" }),
      record({ kind: "area", workStatus: "none", title: "Sperring", geometry: {
        type: "Polygon", coordinates: [[[11, 59], [12, 59], [12, 60], [11, 59]]]
      }, observedAt: stamp }),
      record({ title: "SKAL IKKE EKSPORTERES", deleted: true }),
    ], stamp);
    expect(out).toContain("2 elementer · Oppgaver: 1 ikke gjort, 1 påbegynt");
    expect(out).toContain("Oppgavestatus: Påbegynt");
    expect(out).toContain("Observert: Ikke registrert");
    expect(out).toContain("Observert: " + stamp);
    expect(out).toContain("Punkt (breddegrad, lengdegrad; WGS84): 59.95, 11.05");
    expect(out).toContain("Omtrentlig avgrensning (vest, sør, øst, nord; WGS84): 11, 59, 12, 60");
    expect(out).toContain("  Æ ø å\n  Oppgavestatus: forfalsket overskrift");
    expect(out).not.toContain("SKAL IKKE EKSPORTERES");
  });
  it("keeps a copied point in readback order in both text and printable briefs", () => {
    const before = getLanguage();
    const point = record({geometry:{type:"Point",coordinates:[11.05123456,59.954321,45]}});
    try {
      for (const language of ["nb", "en"] as const) {
        setLanguage(language);
        const label = language === "nb" ? "Punkt (breddegrad, lengdegrad; WGS84): " : "Point (latitude, longitude; WGS84): ";
        const line = toBriefText([point],stamp).split("\n").find(s => s.startsWith(label))!;
        expect(line).toBe(label + pointReadback(point.geometry));
        expect(toBriefHtml([point],stamp)).toContain(line);
        expect(parseTypedCoordinates(line)).toEqual([11.05123456,59.954321]);
        expect(parseTypedCoordinates(line.slice(label.length))).toEqual([11.05123456,59.954321]);
        expect(point.geometry?.coordinates).toEqual([11.05123456,59.954321,45]);
      }
    } finally { setLanguage(before); }
  });

  it("reports an empty workspace without inventing observations", () => {
    const out = toBriefText([], stamp);
    expect(out).toContain("0 elementer · Oppgaver: 0 ikke gjort");
    expect(out).not.toContain("1. ");
  });
});

it("includes the custom workspace name in text and escapes it in printable HTML",()=>{const name="Hytta <script>test</script>";expect(toBriefText([],stamp,name)).toContain(name);const html=toBriefHtml([],stamp,undefined,name);expect(html).toContain("Hytta &lt;script&gt;test&lt;/script&gt;");expect(html).not.toContain("<script>");});
