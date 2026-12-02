import {test,expect} from "vitest";
import {readTheme,resolveTheme} from "../apps/web/src/appearance.ts";
test("appearance preference falls back to the system without inventing persisted state",()=>{
 expect(readTheme(null)).toBe("system");expect(readTheme("unexpected")).toBe("system");
 expect(readTheme("light")).toBe("light");expect(readTheme("dark")).toBe("dark");
 expect(resolveTheme("system",true)).toBe(true);expect(resolveTheme("system",false)).toBe(false);
 expect(resolveTheme("dark",false)).toBe(true);expect(resolveTheme("light",true)).toBe(false);
});
