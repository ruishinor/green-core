import { afterEach, expect, it, vi } from "vitest";
import proj4 from "proj4";
import { historyChoices } from "../apps/web/src/reference/history.ts";
import { osloGrid } from "../apps/web/src/reference/oslo.ts";
import { hasCentreDetail } from "../apps/web/src/reference/projected-grid.ts";
import { finerInYear, projectsAt, readProjects } from "../apps/web/src/reference/projects.ts";
import { aerialViewer } from "../apps/web/src/reference/presentation.ts";
import { square, type Point } from "../apps/web/src/reference/area.ts";

it("a missing Oslo photo centre can be opaque white or black, even when other parts have detail", () => {
  const block = (grey:number, alpha:number) => Uint8ClampedArray.from(
    Array.from({length:256},()=>[grey,grey,grey,alpha]).flat(),
  );
  expect(hasCentreDetail(block(253,255))).toBe(false);
  expect(hasCentreDetail(block(2,255))).toBe(false);
  expect(hasCentreDetail(block(100,0))).toBe(false);
  expect(hasCentreDetail(block(130,255))).toBe(true);
});

const town: Point = [11.0496, 59.9556];
const project = (projectId: number, orthophotoType: number, photoDate: string, pixelSize = 0.1) => ({
  projectId, projectName: "Test " + projectId,
  metadata: { photoDate, orthophotoType, pixelSize, publishedDate: "2025-01-01" },
});
afterEach(() => vi.unstubAllGlobals());

it("uses project dates, keeps flights on the same day and separates other products", () => {
  const rows = readProjects({ projects: [
    project(1, 6, "2025-06-12"), project(2, 2, "1940-08-21T00:00:00"),
    project(3, 7, "2018-01-01"), project(4, 9, "2019-02-16", 0.2),
    project(5, 1, "2019-02-16"), project(6, 8, "2020-02-30", 0),
  ] });
  expect(rows.map(row => row.id)).toEqual([5,4,2,1,3,6]);
  expect(rows[2]).toMatchObject({ type: "ortho", date: "1940-08-21" });
  expect(rows[3].type).toBe("satellite");
  expect(rows[4].type).toBe("infrared");
  expect(rows[5]).toEqual({ id: 6, name: "Test 6", type: "rectified", date: undefined, metres: undefined });
  expect(readProjects({ projects: [{ projectId: 55, projectName: "Year only", metadata: {
    photoDate: "1961-02-10", year: 1962, publishedDate: "2020-01-01",
  } }] })[0].date).toBeUndefined();
});

it("offers a finer orthophoto from the same year without displacing the newest project", () => {
  const rows = readProjects({projects:[
    project(1, 1, "2025-09-02", 0.25), project(2, 1, "2025-06-11", 0.10),
    project(3, 9, "2025-05-19", 0.08), project(4, 1, "2025-05-17", 0.08),
    project(5, 6, "2025-06-12", 0.03), project(6, 7, "2025-06-10", 0.05),
    project(7, 1, "2024-09-02", 0.04), project(8, 1, "invalid", 0.01),
    project(9, 1, "2025-04-15", 0.079999999)
  ]});
  expect(finerInYear(rows,rows[0])).toMatchObject({id:3});
  expect(rows[0].id).toBe(1);
  for (const row of rows.filter(r=>[3,5,6,7,8].includes(r.id))) expect(finerInYear(rows,row)).toBeUndefined();
  expect(finerInYear(rows,{...rows[0],metres:undefined})).toBeUndefined();
});

it("rejects ambiguous or unusable identifiers and never opens a link supplied by a project", () => {
  const item = project(1, 6, "2025-06-12");
  for (const projects of [null, [item,item], [{...item, projectId:"1&more"}], [{...item,projectName:"bad\nname"}]])
    expect(() => readProjects({projects})).toThrow("invalid");
  expect(aerialViewer(town, 2687)).toBe("https://www.norgeibilder.no/?wkid=25833&xmin=279064&ymin=6652668&xmax=279832&ymax=6653436&id=2687");
  expect(aerialViewer(town, -1)).toBe(aerialViewer(town));
});

it("sends only the chosen point to the fixed catalogue and never follows redirects", async () => {
  const fetcher = vi.fn(async (_url: string, _init: RequestInit) => Response.json({ projects: [] }));
  vi.stubGlobal("fetch",fetcher);
  const signal = new AbortController().signal;
  await expect(projectsAt(town,signal)).resolves.toEqual([]);
  await expect(projectsAt([0,0],signal)).rejects.toMatchObject({ reason: "outside" });
  expect(fetcher).toHaveBeenCalledTimes(1);
  const [url, init] = fetcher.mock.calls[0];
  expect(url).toBe("https://backend-api.klienter-prod-k8s2.norgeibilder.no/projects");
  expect(init).toMatchObject({ method:"POST", redirect:"error", referrerPolicy:"no-referrer", credentials:"omit" });
  expect(JSON.parse(String(init.body))).toEqual({
    geometry: { type:"Point", coordinates:town }, inputWkid:4326, outputWkid:4326,
    returnGeometry:false, returnMetadata:true, stopOnCover:false,
  });
});

it("keeps the Oslo UTM crop aligned with the projected image grid, including the direction of north", () => {
  const point: Point = [10.7389,59.9139];
  expect(historyChoices(point)).toEqual(["oslo-latest","oslo-1937","n5","m711"]);
  expect(historyChoices(town)).toEqual(["lillestrom-hans","n5","m711"]);
  const { matrix: [a,b,c,d], source: [w,s,e,n], bounds } = osloGrid(point);
  const target = square(point, 768);
  expect(bounds).toEqual(target.bounds);
  const [x0,y0,x1,y1] = target.bbox.split(",").map(Number);
  const utm = "+proj=utm +zone=32 +datum=WGS84 +units=m +no_defs";
  for (const u of [-0.5,0,0.5]) for (const v of [-0.5,0,0.5]) {
    const [x,y] = proj4("EPSG:3857",utm,[x0+(u+0.5)*(x1-x0),y1-(v+0.5)*(y1-y0)]);
    const du = 0.5 + a*u + c*v, dv = 0.5 + b*u + d*v;
    expect(Math.hypot(w+(e-w)*du-x,n-(n-s)*dv-y)).toBeLessThan(0.06);
  }
});
