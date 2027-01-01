import type { FeatureCollection } from "geojson";

export type AreaResult = {
  title:string; kind:"address" | "cadastralAddress" | "building";
  lon:number; lat:number; uncertain:boolean;
};
type Entry = AreaResult & { key:string };
const fold = (name:string) => name.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu,"")
  .replaceAll("ø","o").replaceAll("æ","ae").replace(/\s+/gu," ").replace(/(\d) (\p{L})$/u,"$1$2");
const order = new Intl.Collator("nb",{numeric:true,sensitivity:"base"});

// Index only the verified, currently open area. No search terms, file names
// or coordinates are sent to a provider or written to search history.
export function areaSearch(data: FeatureCollection | undefined, buildingIds: boolean) {
  if (!data) return;
  const entries: Entry[] = [];
  for (const {geometry,properties:p} of data.features) {
    if (geometry.type !== "Point" || !p) continue;
    const kind = p.kind;
    const title = kind === "address" ? p.street + " " + p.house : kind === "cadastralAddress" ? p.label
      : buildingIds && kind === "building" ? p.number : undefined;
    if (!title) continue;
    const [lon,lat] = geometry.coordinates;
    entries.push({title,kind,lon,lat,key:fold(title),uncertain:p.positionVerified !== true && kind !== "address"});
  }
  if (!entries.length) return;

  return (query:string): AreaResult[] => {
    const phrase = fold(query).replace(/^m (?=\d+\/)/,"");
    if (phrase.length < 2) return [];
    const parts = phrase.split(" ");
    const found = entries.filter(entry => {
      if (entry.kind !== "address") return entry.key === phrase;
      // A numeric suffix must not turn 19 into 190. Keep letter variants.
      const words = entry.key.split(" ");
      return parts.every(q => /^\d+$/.test(q)
        ? words.at(-1)?.replace(/\p{L}$/u,"") === q
        : words.some(word => word.startsWith(q)));
    });
    return found.sort((a,b) => Number(b.key === phrase)-Number(a.key === phrase) || order.compare(a.title,b.title)).slice(0,10);
  };
}
