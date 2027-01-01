import { describe, expect, it } from "vitest";
import { decodePolyline, enturRequest, formatDistance, formatDuration, instruction, isCoordinateQuery, osrmUrl, parseEntur, parseOsrm, parseTypedCoordinates } from "../apps/web/src/route-planning.ts";

const a = { lon: 11.049, lat: 59.955, label: "A" }, b = { lon: 10.75, lat: 59.911, label: "B" }, c = { lon: 10.9, lat: 59.93, label: "C" };

describe("route planning", () => {
  it("asks the OpenStreetMap router for alternatives only between two places", () => {
    expect(osrmUrl("car", [a, b])).toBe("https://routing.openstreetmap.de/routed-car/route/v1/driving/11.049000,59.955000;10.750000,59.911000?overview=full&geometries=geojson&steps=true&alternatives=3");
    expect(osrmUrl("foot", [a, c, b])).toContain("/routed-foot/route/v1/driving/11.049000,59.955000;10.900000,59.930000;10.750000,59.911000?");
    expect(osrmUrl("bike", [a, c, b])).toContain("alternatives=false");
    expect(() => osrmUrl("car", [a])).toThrow();
    expect(() => osrmUrl("car", [a, { lon: 0, lat: 91, label: "" }])).toThrow();
    expect(() => osrmUrl("car", Array(11).fill(a))).toThrow();
  });

  it("reads routes, legs and turn instructions, and drops malformed routes", () => {
    const options = parseOsrm("car", { code: "Ok", routes: [
      { distance: 21500, duration: 1320, geometry: { coordinates: [[11.049, 59.955], [10.75, 59.911]] }, legs: [{ distance: 21500, duration: 1320, summary: "Fetveien, E6",
        steps: [{ name: "Voldgata", distance: 13, maneuver: { type: "depart" } }, { name: "Fetveien", distance: 900, maneuver: { type: "roundabout", modifier: "right", exit: 2 } }, { name: "", distance: 0, maneuver: { type: "arrive" } }] }] },
      { distance: 1, duration: 1, geometry: { coordinates: [[1, 2]] }, legs: [] },
    ] }, "nb");
    expect(options).toHaveLength(1);
    expect(options[0]).toMatchObject({ distance: 21500, duration: 1320, summary: "Fetveien og E6" });
    expect(options[0]!.legs[0]!.steps.map(s => s.text)).toEqual(["Start på Voldgata", "Ta 2. avkjøring i rundkjøringen inn på Fetveien", "Du er fremme"]);
    expect(parseOsrm("car", { code: "NoRoute", routes: [] }, "nb")).toEqual([]);
    expect(instruction({ name: "Storgata", maneuver: { type: "turn", modifier: "left" } }, "en")).toBe("Turn left onto Storgata");
    expect(instruction({ maneuver: { type: "arrive" } }, "en", false)).toBe("You have reached the stop");
  });

  it("asks Entur for a journey and reads departure, lines and the drawn path", () => {
    const body = enturRequest(a, b, { kind: "arrive", at: "2026-12-07T08:00" });
    expect(body.variables).toMatchObject({ from: { coordinates: { latitude: 59.955, longitude: 11.049 } }, arriveBy: true });
    expect(typeof body.variables.dateTime).toBe("string");
    expect(enturRequest(a, b, { kind: "now" }).variables.dateTime).toBeNull();
    const options = parseEntur({ data: { trip: { tripPatterns: [{ expectedStartTime: "2026-12-07T08:00:00+01:00", expectedEndTime: "2026-12-07T08:21:00+01:00", duration: 1260, walkDistance: 380, distance: 18000,
      legs: [{ mode: "foot", duration: 300, distance: 380, pointsOnLink: { points: "_p~iF~ps|U_ulLnnqC" } }, { mode: "rail", line: { publicCode: "L1" }, duration: 960, distance: 17620, fromPlace: { name: "Lillestrøm" }, toPlace: { name: "Oslo S" }, pointsOnLink: { points: "_p~iF~ps|U_ulLnnqC" } }] }] } } });
    expect(options).toHaveLength(1);
    expect(options[0]).toMatchObject({ mode: "transit", duration: 1260, summary: "L1" });
    expect(options[0]!.transit!.legs.map(l => [l.mode, l.line])).toEqual([["foot", null], ["rail", "L1"]]);
    expect(parseEntur({ errors: [{ message: "x" }] })).toEqual([]);
  });

  it("decodes encoded polylines and rejects truncated ones", () => {
    expect(decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]]);
    expect(decodePolyline("_p~iF~ps|U_")).toEqual([]);
  });

  it("formats time, distance and typed coordinates like a map app", () => {
    expect(formatDuration(1320, "nb")).toBe("22 min");
    expect(formatDuration(5400, "nb")).toBe("1 t 30 min");
    expect(formatDuration(7200, "en")).toBe("2 hr");
    expect(formatDistance(430, "nb")).toBe("430 m");
    expect(formatDistance(4000, "nb")).toBe("4,0 km");
    expect(formatDistance(21500, "en")).toBe("22 km");
    expect(parseTypedCoordinates("59.95, 11.05")).toEqual([11.05, 59.95]);
    expect(parseTypedCoordinates("59,95 11,05")).toEqual([11.05, 59.95]);
    expect(parseTypedCoordinates("90 11")).toBeNull();
    expect(parseTypedCoordinates("Storgata 1")).toBeNull();
  });

  it("recognises labelled legacy points without guessing the order of plain pairs", () => {
    for (const text of ["Punkt (lengdegrad, breddegrad; WGS84): 11.05, 59.95",
      "Point (longitude, latitude; WGS84): 11.05, 59.95", "[11.05,59.95]", "59,95 11,05"]) {
      expect(parseTypedCoordinates(text)).toEqual([11.05,59.95]);
      expect(isCoordinateQuery(text)).toBe(true);
    }
    expect(parseTypedCoordinates("11.05, 59.95")).toEqual([59.95,11.05]);
    expect(parseTypedCoordinates("1e-7, -179.99")).toEqual([-179.99,1e-7]);
    for (const invalid of ["[11,60,8]", "[11,180]", "[181,1]", "91 10", "59.95, ", "1e309, 11.05"]) {
      expect(parseTypedCoordinates(invalid)).toBeNull();
      expect(isCoordinateQuery(invalid)).toBe(true);
    }
    for (const address of ["Storgata 1", "17. mai-gata", "2000", "888888"]) {
      expect(isCoordinateQuery(address)).toBe(false);
    }
  });
});
