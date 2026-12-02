import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseMetAlerts, parseAwarenessLevel, parseCap, capPolygonToRing, reconcileNotices, relation, parseDsbShelters, parseDsbShelterPage, isActive, noticePhase } from "@gc/sources";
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

describe("DSB WFS page and source boundaries", () => {
  const page = (point: string, places = "", id = "exercise-1", returned = "1") =>
    `<FeatureCollection numberMatched="unknown" numberReturned="${returned}" next="https://example.invalid/next">
      <member><layer_340><romnr>${id}</romnr><plasser>${places}</plasser>
      <msGeometry>${point}</msGeometry><adresse>Fictional test</adresse></layer_340></member></FeatureCollection>`;
  const point = '<Point srsName="urn:ogc:def:crs:EPSG::32633"><pos>500000 6600000</pos></Point>';
  it("preserves page metadata and unknown capacity without claiming complete coverage", () => {
    const original = parseDsbShelterPage(fx("dsb_shelters_sample.xml"));
    expect(original.numberReturned).toBe(3);
    expect(original.numberMatched).toBeNull();
    expect(original.hasContinuation).toBe(true);
    const result = parseDsbShelterPage(page(point));
    expect(result.items[0]).toMatchObject({ id: "exercise-1", places: null });
    expect(parseDsbShelterPage(page(point, "0")).items[0].places).toBe(0);
  });
  it("rejects unsupported CRS, invalid geometry, counts and missing identities", () => {
    for (const invalid of [
      page(point.replace("32633", "4258")),
      page(point.replace(' srsName="urn:ogc:def:crs:EPSG::32633"', "")),
      page(point.replace("500000 6600000", "")),
      page(point.replace("500000 6600000", "500000 6600000 5")),
      page(point, "-1"), page(point, "unknown"), page(point, "", ""),
      page(point, "", "exercise-1", "2"),
      "<ExceptionReport/>",
      "<!DOCTYPE FeatureCollection><FeatureCollection numberReturned=\"0\"/>",
    ]) expect(() => parseDsbShelterPage(invalid)).toThrow();
  });
});

describe("CAP input boundary", () => {
  it("rejects malformed or out-of-range coordinates, not coercing empty fields to zero", () => {
    for (const bad of ["59.9, 59.9,11.1 60,11.1", "59.9,11,4 59.9,11.1 60,11.1",
      "91,11 59.9,11.1 60,11.1", "59.9,181 59.9,11.1 60,11.1", "59.9,0xB 59.9,11.1 60,11.1",
      "59.9,11 59.9,11 59.9,11"]) expect(() => capPolygonToRing(bad)).toThrow();
  });
  it("preserves opaque numeric-looking identifiers and rejects incomplete or unsupported event identities", () => {
    const valid = fx("synthetic_cap_update.xml");
    expect(parseCap(valid.replace("<identifier>SYN-2</identifier>", "<identifier>00123</identifier>"), "nve", T).providerId).toBe("00123");
    for (const bad of [
      valid.replace("<identifier>SYN-2</identifier>", ""),
      valid.replace("<msgType>Update</msgType>", "<msgType>Ack</msgType>"),
      valid.replace("<status>Test</status>", "<status>Unknown</status>"),
      valid.replace("<sent>2026-12-01T16:00:00+01:00</sent>", "<sent>bad-date</sent>"),
      valid.replace(/<references>.*?<\/references>/, ""),
      valid.replace("test@example.invalid,SYN-1,2026-12-01T15:00:00+01:00", "test@example.invalid,SYN-1"),
      valid.replace("</alert>", ""),
      valid.replace("<alert ", "<!DOCTYPE alert><alert "),
    ]) expect(() => parseCap(bad, "nve", T)).toThrow();
  });
  it("does not classify fractional or unsupported awareness levels", () => {
    expect(parseAwarenessLevel("2.5; yellow")).toEqual({ level: null, colour: "yellow" });
    expect(parseAwarenessLevel("2; yellow").level).toBe(2);
  });
});
