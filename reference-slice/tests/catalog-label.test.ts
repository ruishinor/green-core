import {test,expect} from "vitest";
import {catalogLabel,nb,en,setLanguage} from "../apps/web/src/i18n.ts";
test("unrecognized display values do not imply verified information",()=>{
 try {
  setLanguage("nb");
  expect(catalogLabel(nb.verifications,"confirmed")).toBe("Bekreftet");
  expect(catalogLabel(nb.verifications,"future_state")).toBe("Ukjent");
  expect(catalogLabel(nb.verifications,"constructor")).toBe("Ukjent");
  setLanguage("en");
  expect(catalogLabel(en.sources,"future_source")).toBe("Unknown");
  expect(catalogLabel(en.sources,"__proto__")).toBe("Unknown");
 } finally {setLanguage("nb");}
});
