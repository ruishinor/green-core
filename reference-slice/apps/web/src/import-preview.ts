import { fromGeoJSON } from "./io.ts";
import { gpx as gpxToGeoJSON, kml as kmlToGeoJSON } from "@tmcw/togeojson";
import { MAX_IMPORT_ITEMS } from "./repo.ts";
import { ItemFields } from "@gc/domain";
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
function boundInput(text: string) {
  if (text.length > MAX_IMPORT_BYTES || new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) throw new Error("File too large");
}
export function previewGeoJSON(text: string) {
  boundInput(text);
  return previewFeatures(JSON.parse(text));
}
export function previewMapXML(text: string, filename: string) {
  boundInput(text);
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(text)) throw new Error("XML declarations not supported");
  const extension = filename.toLowerCase().split(".").pop();
  const doc = new DOMParser().parseFromString(text, "application/xml");
  const root = doc.documentElement;
  if (!root || doc.getElementsByTagNameNS("*", "parsererror").length || root.localName === "parsererror") throw new Error("Invalid XML");
  const ns = root.namespaceURI;
  if (extension === "kml" && root.localName === "kml" && (!ns || ns === "http://www.opengis.net/kml/2.2" || ns === "http://earth.google.com/kml/2.1")) return previewFeatures(kmlToGeoJSON(doc));
  if (extension === "gpx" && root.localName === "gpx" && (!ns || ns === "http://www.topografix.com/GPX/1/1" || ns === "http://www.topografix.com/GPX/1/0")) return previewFeatures(gpxToGeoJSON(doc));
  throw new Error("Unexpected XML format");
}
function previewFeatures(value: any) {
  if (value?.crs !== undefined) throw new Error("Unsupported coordinate reference");
  const features = value?.type === "FeatureCollection" ? value.features : value?.type === "Feature" ? [value] : null;
  if (!Array.isArray(features) || features.length > MAX_IMPORT_ITEMS) throw new Error("Unsupported collection or count");
  const fields: ItemFields[] = [], skipped: number[] = [];
  let unresolvedLinks=0;
  for (const [index, feature] of features.entries()) {
    if (!feature || feature.type !== "Feature" || !Object.hasOwn(feature, "geometry") || feature.crs!==undefined ||
        (feature.properties != null && (typeof feature.properties !== "object" || Array.isArray(feature.properties)))) {
      skipped.push(index + 1); continue;
    }
    try {
      const result = fromGeoJSON({type:"FeatureCollection",greenCore:value.greenCore,features:[feature]});
      const parsed = ItemFields.safeParse({ ...result.fields[0], sourceType:"reported_by_other", verification:"unverified" });
      if (result.skipped.length || !result.fields.length || !parsed.success) skipped.push(index + 1);
      else {fields.push(parsed.data);unresolvedLinks+=result.unresolvedLinks.length;}
    } catch { skipped.push(index + 1); }
  }
  return {fields, skipped, unresolvedLinks};
}
