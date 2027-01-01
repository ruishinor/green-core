import type { FeatureCollection } from "geojson";
import { foldName } from "../municipality-search.ts";

export type AreaNumber = { kind:"address" | "cadastralAddress" | "building"; sourceId:string };
export type AreaResult = AreaNumber & {
  title:string;
  lon:number; lat:number; positionVerified?:boolean;
};
type Entry = AreaResult & { key:string };
const fold = (name:string) => foldName(name).replace(/\s+/gu," ").replace(/(\d) (\p{L})$/u,"$1$2");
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
    entries.push({title,kind,sourceId:p.sourceId,lon,lat,key:fold(title),positionVerified:p.positionVerified});
  }
  if (!entries.length) return;

  return (query:string): AreaResult[] => {
    const phrase = fold(query).replace(/^m (?=\d+\/)/,"");
    if (phrase.length < 2) return [];
    const parts = phrase.split(" ");
    const found = entries.filter(entry => {
      if (entry.key === phrase) return true;
      if (entry.kind !== "address") return false;
      // A numbered street such as Vei 605 may itself precede the house
      // number. Keep all numeric tokens exact while allowing house letters.
      const words = entry.key.split(" ");
      const house = words.pop()?.replace(/\p{L}$/u,"");
      return parts.every((q,i) => /^\d+$/.test(q)
        ? words.includes(q) || (i === parts.length-1 && house === q)
        : /^\d+\p{L}$/u.test(q) ? entry.key.endsWith(" "+q) || words.includes(q)
        : words.some(word => word.startsWith(q)));
    });
    return found.sort((a,b) => Number(b.key === phrase)-Number(a.key === phrase) || order.compare(a.title,b.title)).slice(0,10);
  };
}
