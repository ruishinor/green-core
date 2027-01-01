import type { Bounds, Point } from "./area.ts";

// Published display caches. Each selection is tied to one project and its
// actual UTM tile matrix. Envelopes include holes, particularly over water.
const west = { zone:32, x:-9497963.942936342, y:9997963.942936342, level:18, step:0.29796254464794225 } as const;
const north = { zone:33, x:-2500000, y:9045984, level:16, step:0.33072982812632296 } as const;
const east = { ...north, zone:32, x:-2000000 } as const;
const eu = "https://tiles-eu1.arcgis.com/";
const oygarden = eu+"WwaiT7wLEngTyA4o/arcgis/rest/services/flyfoto";
const bodo = eu+"bUDP8dxTEFYEUa8w/arcgis/rest/services/";
export type Flight = {
  grid: typeof west | typeof north | typeof east;
  extent: Bounds;
  item: string;
  service: string;
  credit: string;
  dates: string[];
  width: 120 | 192 | 208;
  sourceMetres?: number;
  modern: boolean;
};
export const flights = {
  "lillestrom-hans": {
    grid:west, extent:[11.025849,59.907049,11.146113,60.028784], width:120,
    item:"e4b9a4b85e9e4dc1b699843ea41c34c7", credit:"Dronegruppen i Lillestrøm kommune",
    service:eu+"ji6KVxnfkBVz87Ln/arcgis/rest/services/Dronekartlegging_i_forbindelse_med_ekstremv%C3%A6ret_Hans",
    dates:["2023-08-16","2023-08-18","2023-08-22","2023-08-23"], modern:false,
  },
  "oygarden-2026": {
    grid:west, extent:[4.655926,60.131905,5.275394,60.757412], width:192,
    item:"193a1a52ccfc4b3aabe63f6414da6621", credit:"Øygarden kommune",
    service:oygarden+"2026", dates:["2026"], modern:true,
  },
  "oygarden-2023": {
    grid:west, extent:[4.669649,60.134517,5.250324,60.758805], width:192,
    item:"845b9f3bbf8f42f2b4aa15cb7c6d02db", credit:"Øygarden kommune / Geovekst, Hexagon Geosystem Services Norway AS",
    service:oygarden+"2023", dates:["2023-04-20","2023-04-21"], sourceMetres:0.10, modern:false,
  },
  "oygarden-1962": {
    grid:west, extent:[4.655129,60.134301,5.235572,60.754966], width:192,
    item:"beac1e949acf4ff28aecf82f48be8e3e", credit:"Øygarden kommune / Geovekst, Nor-Fly, COWI",
    service:oygarden+"1962", dates:["1962-05-26"], sourceMetres:0.20, modern:false,
  },
  "bodo-june": {
    grid:north, extent:[14.351597,67.272044,14.432344,67.287069], width:208,
    item:"2cd0291a8d2c44dc9396530e81c0bdda", credit:"Bodø kommune",
    service:bodo+"Ortofoto_Sentrum_Drone25062025_751", dates:["2025-06-25"], modern:true,
  },
  "bodo-may": {
    grid:north, extent:[14.350019,67.2719,14.431794,67.287435], width:208,
    item:"afa0beb13a6146668a4a982cace4f48b", credit:"Bodø kommune",
    service:bodo+"Bod%C3%B8Sentrum", dates:["2025-05-11","2025-05-22"], modern:false,
  },
  "sarpsborg-2017": {
    grid:east, extent:[11.073708,59.261431,11.143326,59.295273], width:208,
    item:"e4de794694cf47afb89db95002c7bc55", credit:"Sarpsborg kommune",
    service:"https://tiles.arcgis.com/tiles/43oQDcO8lvhTZSOO/arcgis/rest/services/Ortofoto_2017_HiRes",
    dates:["2017"], modern:false,
  },
  "olderdalen-2025": {
    grid:north, extent:[20.530073,69.601002,20.536872,69.602697], width:120,
    item:"7178289e93aa4cfba479d4781ed70ee8", credit:"Troms fylkeskommune",
    service:eu+"U1hRksOlPi5uQQht/arcgis/rest/services/Fergeleie_Olderdalen_UTM33", dates:["2025-08"], modern:true,
  },
} satisfies Record<string,Flight>;
export type FlightKind = keyof typeof flights;
export const flightKinds = Object.keys(flights) as FlightKind[];
export const isFlight = (key: string): key is FlightKind => Object.hasOwn(flights,key);
export function flightChoices([x,y]: Point) {
  return flightKinds.filter(key => {
    const [w,s,e,n] = flights[key].extent;
    return x >= w && x <= e && y >= s && y <= n;
  });
}
