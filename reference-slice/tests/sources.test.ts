import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseMetAlerts, parseCap, capPolygonToRing, reconcileNotices, relation, parseDsbShelters, isActive, noticePhase } from "@gc/sources";
const fx = (f: string) => readFileSync(new URL(`./fixtures/${f}`, import.meta.url), "utf8");
const T = "2026-12-01T18:00:00+01:00";

describe("MET MetAlerts 2.0", () => {
  const r = parseMetAlerts(JSON.parse(fx("metalerts_current.json")), T);
  it("parses every real feature without rejection", () => {
    expect(r.rejected).toEqual([]);
    expect(r.items.length).toBeGreaterThan(0);
  });
  it("keeps provider semantics explicit", () => {
    for (const n of r.items) {
      expect(n.extentSemantics).toBe("provider_defined_warning_area");
      expect([1, 2, 3, 4, null]).toContain(n.level);
      expect(n.attribution).toMatch(/MET Norway/);
    }
  });
  it("rejects a malformed feature without dropping the others", () => {
    const json = JSON.parse(fx("metalerts_current.json"));
    json.features.push({ type: "Feature", geometry: null, properties: {} });
    const r2 = parseMetAlerts(json, T);
    expect(r2.rejected.length).toBe(1);
    expect(r2.items.length).toBe(r.items.length);
  });
});

describe("CAP 1.2 (NVE)", () => {
  it("swaps CAP lat,lon to GeoJSON lon,lat and closes rings", () => {
    expect(capPolygonToRing("59.9,11.0 59.9,11.1 60.0,11.1")).toEqual([[11.0, 59.9], [11.1, 59.9], [11.1, 60.0], [11.0, 59.9]]);
  });
  it("parses a real NVE flood CAP message", () => {
    const n = parseCap(fx("nve_flood_cap_item.xml"), "nve", T);
    expect(n.msgType).toBe("Alert");
    expect(n.level).toBe(2);
    const c = n.geometry.type === "Polygon" ? n.geometry.coordinates[0][0] : n.geometry.coordinates[0][0][0];
    // Norway: lon roughly 4..32, lat 57..72 — a swapped parse would fail this.
    expect(c[0]).toBeGreaterThan(3); expect(c[0]).toBeLessThan(33);
    expect(c[1]).toBeGreaterThan(57); expect(c[1]).toBeLessThan(72);
  });
  it("applies Update and Cancel via <references>", () => {
    const base = { ...parseCap(fx("synthetic_cap_update.xml"), "nve", "2026-12-01T15:00:00+01:00"), providerId: "SYN-1", sent: "2026-12-01T15:00:00+01:00", msgType: "Alert" as const, references: [], referenceKeys: [] };
    const upd = parseCap(fx("synthetic_cap_update.xml"), "nve", "2026-12-01T16:00:00+01:00");
    const can = parseCap(fx("synthetic_cap_cancel.xml"), "nve", "2026-12-01T17:00:00+01:00");
    expect([...reconcileNotices([base, upd]).values()].map(n => n.providerId)).toEqual(["SYN-2"]);
    expect(reconcileNotices([base, upd, can]).size).toBe(0);
    expect(isActive(can, new Date())).toBe(false);
  });
  it("cancellation is independent of input and retrieval order and does not cross status namespaces", () => {
    const upd = parseCap(fx("synthetic_cap_update.xml"), "nve", T);
    const can = parseCap(fx("synthetic_cap_cancel.xml"), "nve", T);
    expect(reconcileNotices([can, upd]).size).toBe(0);
    expect(reconcileNotices([upd, can]).size).toBe(0);
    expect(reconcileNotices([{ ...upd, status: "Actual" }, can]).size).toBe(1);
  });
  it("distinguishes temporal state from operational eligibility", () => {
    const notice = { ...parseCap(fx("synthetic_cap_update.xml"), "nve", T), validFrom: "2026-12-03T00:00:00Z", validTo: "2026-12-04T00:00:00Z" };
    expect(noticePhase(notice, new Date("2026-12-01T00:00:00Z"))).toBe("upcoming");
    expect(noticePhase(notice, new Date("2026-12-03T00:00:00Z"))).toBe("in_effect");
    expect(noticePhase(notice, new Date("2026-12-04T00:00:00Z"))).toBe("expired");
    expect(isActive(notice, new Date("2026-12-03T12:00:00Z"))).toBe(false);
    expect(isActive({ ...notice, status: "Actual" }, new Date("2026-12-03T12:00:00Z"))).toBe(true);
  });
  it("answers overlap with provider-area wording, not impact", () => {
    const upd = parseCap(fx("synthetic_cap_update.xml"), "nve", T);
    const inside = { type: "Polygon" as const, coordinates: [[[11.04, 59.95], [11.06, 59.95], [11.06, 59.96], [11.04, 59.95]]] };
    const outside = { type: "Point" as const, coordinates: [5.32, 60.39] };
    expect(relation(upd, inside)).toBe("overlaps_warning_area");
    expect(relation(upd, outside)).toBe("outside_warning_area");
  });
});

describe("DSB public shelters WFS (GML 3.2, EPSG:32633)", () => {
  it("parses and reprojects to WGS84 within Norway", () => {
    const s = parseDsbShelters(fx("dsb_shelters_sample.xml"));
    expect(s.length).toBe(3);
    for (const x of s) {
      expect(x.lon).toBeGreaterThan(4); expect(x.lon).toBeLessThan(32);
      expect(x.lat).toBeGreaterThan(57); expect(x.lat).toBeLessThan(72);
      expect(x.places).toBeGreaterThan(0);
    }
  });
});
