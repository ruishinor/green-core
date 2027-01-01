import { describe, it, expect } from "vitest";
import { newItemFields, type Item } from "@gc/domain";
import { buildBriefDiagram } from "../apps/web/src/brief-diagram.ts";
import { BRIEF_FIXTURE_CREDIT, insideBriefFixture, snapshotCoversRecords, validBriefPng } from "../apps/web/src/brief-map-contract.ts";
import { toBriefHtml } from "../apps/web/src/brief-export.ts";
import { getLanguage, setLanguage } from "../apps/web/src/i18n.ts";
const stamp = "2026-12-02T10:00:00.000Z";
const record: Item = {
  ...newItemFields("task", null), id: "00000000-0000-4000-8000-000000000002",
  workspaceId: "00000000-0000-4000-8000-000000000001", version: 0, deleted: false,
  createdBy: "local-user", createdAt: stamp, updatedBy: "local-user", updatedAt: stamp,
  title: "Møteplass & adkomst", note: '</pre><img src="https://example.invalid/x"><script>alert(1)</script>'
};
describe("printable committed brief", () => {
  it("escapes authored markup, retains Unicode and excludes deleted records", () => {
    const html = toBriefHtml([record, {...record, deleted: true, title: "HIDDEN-TOMBSTONE"}], stamp);
    expect(html).toContain("Møteplass &amp; adkomst");
    expect(html).toContain("&lt;/pre&gt;&lt;img");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("<script");
    expect(html).not.toContain("HIDDEN-TOMBSTONE");
    expect(html).toContain("default-src 'none'");
    expect(html).toContain("@media print");
  });
  it("uses the selected language", () => {
    const before = getLanguage();
    try {
      setLanguage("en");
      const html = toBriefHtml([], stamp);
      expect(html).toContain('<html lang="en">');
      expect(html).toContain("Green Core – local brief");
      expect(html).toContain("0 items");
    } finally { setLanguage(before); }
  });
});

describe("portable position sketch", () => {
  function checkNumbers(svg: string, expected: number[]) {
    // Enough space for each printed digit and the gap between neighbouring numbers.
    const labels = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>(\d+)<\/text>/g)]
      .map(([, x, y, text]) => ({ x: Number(x), y: Number(y), index: Number(text), width: text!.length * 8 + 4 }));
    expect(labels.map(label => label.index)).toEqual(expected);
    for (const [i, label] of labels.entries()) {
      expect(label.x - label.width / 2).toBeGreaterThan(0);
      expect(label.x + label.width / 2).toBeLessThan(640);
      expect(label.y).toBeGreaterThan(12);
      expect(label.y).toBeLessThan(355);
      for (const prior of labels.slice(0, i)) {
        expect(Math.abs(label.x - prior.x) >= (label.width + prior.width) / 2 ||
          Math.abs(label.y - prior.y) >= 16).toBe(true);
      }
    }
  }
  it("plots committed points, lines and polygon holes with stable record numbers", () => {
    const items: Item[] = [
      record,
      {...record, geometry:{type:"Point",coordinates:[11,60]}},
      {...record, deleted:true, geometry:{type:"Point",coordinates:[-180,0]}},
      {...record, geometry:{type:"LineString",coordinates:[[11,60],[11.1,60.1]]}},
      {...record, geometry:{type:"Polygon",coordinates:[[[11,60],[11.1,60],[11.1,60.1],[11,60]],[[11.02,60.01],[11.03,60.01],[11.03,60.02],[11.02,60.01]]]}}
    ];
    const result = buildBriefDiagram(items);
    expect(result).toHaveProperty("bounds",[11,60,11.1,60.1]);
    if (!("svg" in result)) throw new Error("Expected geometry");
    expect(result.svg).toContain("<circle");
    expect(result.svg).toContain('fill-rule="evenodd"');
    expect(result.svg).toContain('>2</text>');
    expect(result.svg).toContain('>3</text>');
    expect(result.svg).toContain('>4</text>');
    checkNumbers(result.svg, [2, 3, 4]);
    // Shared anchor: an area may not paint over its point or line.
    expect(result.svg.indexOf('fill-rule="evenodd"')).toBeLessThan(result.svg.indexOf("<circle"));
    expect(result.svg).not.toContain("NaN");
    expect(result.svg).not.toContain(record.note);
    const html = toBriefHtml(items, stamp);
    expect(html).toContain(result.svg);
    expect(html).toContain("WGS84");
  });
  it("keeps nearby three-digit numbers distinct at the edges without moving the points", () => {
    const point = (lon: number, lat: number): Item => ({ ...record, geometry: { type: "Point", coordinates: [lon, lat] } });
    const items = [...Array.from({length: 98}, () => record), point(11,60), point(11.00001,60), point(11.1,60), point(11.1,60)];
    const sketch = buildBriefDiagram(items);
    if (!("svg" in sketch)) throw new Error("Expected a readable sketch");
    checkNumbers(sketch.svg, [99, 100, 101, 102]);
    expect(sketch.svg).toContain('<circle cx="36" cy="180"');
    expect(sketch.svg).toContain('<circle cx="604" cy="180"');
    expect(buildBriefDiagram(items)).toEqual(sketch);
  });

  it("keeps all numbered text and valid map bounds if the sketch is too crowded", () => {
    const packed = Array.from({length: 30}, (_, i): Item => ({
      ...record, title: "Task " + (i + 1), geometry: { type:"Point", coordinates:[11,60] },
    }));
    expect(buildBriefDiagram(packed)).toEqual({ reason: "crowded", bounds: [11,60,11,60] });
    const before = getLanguage();
    try {
      for (const lang of ["nb", "en"] as const) {
        setLanguage(lang);
        const html = toBriefHtml(packed, stamp);
        expect(html).toContain(lang === "nb" ? "Tallene ville dekket hverandre" : "The numbers would overlap");
        expect(html).not.toContain('<svg class="brief-diagram"');
        expect(html).toContain("\n30. ");
        expect(html).toContain("\n  Task 30\n");
      }
    } finally { setLanguage(before); }
  });
  it("omits empty, antimeridian and over-limit sketches rather than fabricating coverage", () => {
    expect(buildBriefDiagram([record])).toEqual({reason:"empty"});
    expect(buildBriefDiagram([{...record,geometry:{type:"LineString",coordinates:[[179,60],[-179,60]]}}])).toEqual({reason:"unsupported"});
    expect(buildBriefDiagram(Array.from({length:501},()=>record))).toEqual({reason:"unsupported"});
  });
});

describe("structured printable handover", () => {
  it("distinguishes open tasks and records needing review, and keeps all details", () => {
    const prior = getLanguage();
    try {
      setLanguage("en");
      const html = toBriefHtml([
        {...record,title:"Active & pending",workStatus:"open",dueAt:"2026-12-03T09:00:00.000Z",priority:"high"},
        {...record,title:"Finished task",workStatus:"done",verification:"confirmed",validUntil:"2026-12-01T09:00:00.000Z"},
        {...record,title:"Current record",workStatus:"done",verification:"confirmed"},
        {...record,title:"Deleted private record",deleted:true},
      ],stamp);
      expect(html.indexOf("<h1>Green Core – local brief</h1>")).toBeGreaterThan(0);
      expect(html.indexOf("Private, unencrypted text file.")).toBeGreaterThan(0);
      expect(html.indexOf("Private, unencrypted text file.")).toBeLessThan(html.indexOf("<section>"));
      const summary = html.slice(html.indexOf("<section>"),html.indexOf("</section>"));
      expect(summary).toContain("What is recorded?");
      expect(summary).toContain("What needs checking?");
      expect(summary).toContain("May be out of date");
      expect(summary).toContain("Finished task");
      expect(summary).not.toContain("Current record");
      const next = summary.slice(summary.indexOf("What remains?"));
      expect(next).toContain("Active &amp; pending");
      expect(next).toContain("2026-12-03T09:00:00.000Z");
      expect(next).not.toContain("Finished task");
      expect(html).toContain("Current record");
      expect(html).not.toContain("Deleted private record");
    } finally { setLanguage(prior); }
  });
});

 it("retains ordered named waypoints as escaped handover content",()=>{
 const line:Item={...record,kind:"line",geometry:{type:"LineString",coordinates:[[11,60],[12,61]]},waypointNames:[{position:[12,61],name:"<meeting & check>"}]};
 const html=toBriefHtml([line],stamp);
 expect(html).toContain("2. 12, 61 — &lt;meeting &amp; check&gt;");
 expect(html).not.toContain("<meeting");
 });

describe("optional attributed cached map",()=>{
 it("includes only bounded PNG output, and labels unavailable or invalid snapshots",()=>{
  const before=getLanguage();
  try{
   setLanguage("en");
   const image="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAyAAAAH0AQAAAADtO3TVAAAASElEQVR42u3BAQ0AAADCoPdPbQ43oAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIBnA8VEAAFcbf9TAAAAAElFTkSuQmCC";
   const point:Item={...record,geometry:{type:"Point",coordinates:[11.05,59.95]}};
   expect(validBriefPng("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aH9sAAAAASUVORK5CYII=")).toBe(false);
   expect(validBriefPng(image.slice(0,-1))).toBe(false);
   expect(snapshotCoversRecords([11.03,59.94,11.07,59.97],[11.05,59.95,11.05,59.95])).toBe(true);
   expect(snapshotCoversRecords([11.03,59.94,11.04,59.97],[11.05,59.95,11.05,59.95])).toBe(false);
   expect(validBriefPng(image)).toBe(true);
   expect(insideBriefFixture([11.03,59.94,11.07,59.97])).toBe(true);
   expect(insideBriefFixture([10,59.94,11.07,59.97])).toBe(false);
   const html=toBriefHtml([point],stamp,{image,regionId:"lillestrom",bounds:[11.03,59.94,11.07,59.97]});
   expect(html).toContain('class="brief-basemap"');
   expect(html).toContain(BRIEF_FIXTURE_CREDIT);
   const crowded=toBriefHtml(Array.from({length:30},()=>point),stamp,{image,regionId:"lillestrom",bounds:[11.03,59.94,11.07,59.97]});
   expect(crowded).toContain('class="brief-basemap"');
   expect(crowded).toContain(BRIEF_FIXTURE_CREDIT);
   expect(crowded).toContain("The numbers would overlap");
   // Staged region is not an eligible public/unit-test build identity.
   expect(toBriefHtml([point],stamp,{image,regionId:"bergen-detail",bounds:[11.03,59.94,11.07,59.97]})).not.toContain('class="brief-basemap"');
   expect(snapshotCoversRecords([5.29,60.38,5.35,60.41],[5.32,60.39,5.32,60.39],[5.25,60.34,5.42,60.45])).toBe(true);
   expect(snapshotCoversRecords([5.29,60.38,5.35,60.41],[5.32,60.39,5.32,60.39])).toBe(false);
   expect(html).toContain("30 November 2026");
   const unavailable=toBriefHtml([record],stamp,{reason:"missing"});
   expect(unavailable).toContain("The saved map could not be included");
   expect(unavailable).not.toContain('class="brief-basemap"');
   const invalid=toBriefHtml([record],stamp,{image:'https://example.invalid/x',regionId:"lillestrom",bounds:[11.03,59.94,11.07,59.97]});
   expect(invalid).not.toContain('src="https://example.invalid/x"');
   expect(invalid).toContain("The saved map could not be included");
   expect(toBriefHtml([record],stamp)).not.toContain(BRIEF_FIXTURE_CREDIT);
   expect(toBriefHtml([record],stamp,{image,regionId:"lillestrom",bounds:[11.03,59.94,11.07,59.97]})).not.toContain('class="brief-basemap"');
   expect(toBriefHtml([point],stamp,{image,regionId:"lillestrom",bounds:[11.03,59.94,11.04,59.97]})).not.toContain('class="brief-basemap"');
   expect(toBriefHtml([{...point,workspaceId:"00000000-0000-4000-8000-000000000003"}],stamp,{image,regionId:"lillestrom",bounds:[11.03,59.94,11.07,59.97]})).not.toContain(BRIEF_FIXTURE_CREDIT);
  }finally{setLanguage(before);}
 });
});
