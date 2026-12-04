import { describe, expect, it } from "vitest";
import { MAP_PREFERENCE_KEY, preferredMapMode, readMapPreference, saveMapPreference } from "../apps/web/src/map-preference.ts";
import { HOME_FOCUS_KEY, readHomeFocus, saveHomeFocus } from "../apps/web/src/home-focus.ts";

const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m }; };

describe("background map preference", () => {
  it("uses the full online map when connected unless an offline map was chosen", () => {
    expect(preferredMapMode(null, true, false)).toBe("topo");
    expect(preferredMapMode("topograatone", true, false)).toBe("topograatone");
    expect(preferredMapMode("local", true, false)).toBe("local");
    expect(preferredMapMode(null, false, false)).toBe("local");
    expect(preferredMapMode("topo", false, false)).toBe("local");
    expect(preferredMapMode("topo", true, true)).toBe("local");
    expect(preferredMapMode(null, true, false, false)).toBe("local");
    expect(preferredMapMode("satellite", true, false)).toBe("satellite");
    expect(preferredMapMode("satellite", true, false, true, false)).toBe("topo");
    expect(preferredMapMode("satellite", false, false)).toBe("local");
  });
  it("stores only known map names", () => {
    const s = memory();
    expect(readMapPreference(s)).toBeNull();
    saveMapPreference(s, "local");
    expect(readMapPreference(s)).toBe("local");
    s.setItem(MAP_PREFERENCE_KEY, "https://evil.example/{z}");
    expect(readMapPreference(s)).toBeNull();
    expect(readMapPreference({ getItem: () => { throw new Error("blocked"); }, setItem: () => {} })).toBeNull();
  });
});

describe("primary focus", () => {
  it("round-trips a valid place and rejects anything else", () => {
    const s = memory(), focus = { lon: 10.75, lat: 59.91, zoom: 13, label: "Oslo" };
    expect(readHomeFocus(s)).toBeNull();
    expect(saveHomeFocus(s, focus)).toBe(true);
    expect(readHomeFocus(s)).toEqual(focus);
    expect(saveHomeFocus(s, { ...focus, lat: 91 })).toBe(false);
    s.setItem(HOME_FOCUS_KEY, "{not json");
    expect(readHomeFocus(s)).toBeNull();
    s.setItem(HOME_FOCUS_KEY, JSON.stringify({ ...focus, zoom: 40 }));
    expect(readHomeFocus(s)).toBeNull();
    expect(saveHomeFocus(s, null)).toBe(true);
    expect(s.m.has(HOME_FOCUS_KEY)).toBe(false);
  });
});
