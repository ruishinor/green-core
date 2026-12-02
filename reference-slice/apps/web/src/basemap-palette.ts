// Only local Protomaps paint properties are changed. Never replace the map style,
// source, user-item layers or Terra Draw adapter for an appearance preference.
import { layers, namedFlavor } from "@protomaps/basemaps";
import type { LayerSpecification } from "maplibre-gl";

export function localBasemapLayers(dark: boolean): LayerSpecification[] {
  return layers("protomaps", namedFlavor(dark ? "dark" : "light"), { lang: "nb" }).flatMap<LayerSpecification>((l) => {
    if (l.type !== "symbol") return [l];
    if (!["roads", "places"].includes(l["source-layer"] ?? "") || !l.layout?.["text-field"]) return [];
    const layout = Object.fromEntries(Object.entries(l.layout).filter(([k]) => !k.startsWith("icon-")));
    const paint = Object.fromEntries(Object.entries(l.paint ?? {}).filter(([k]) => !k.startsWith("icon-")));
    return [{ ...l, layout: { ...layout, "text-font": ["sans-serif"] }, paint } as typeof l];
  });
}
export type PaintChange = { id: string; key: string; previous: unknown; next: unknown };
export function basemapPaintChanges(from: LayerSpecification[], to: LayerSpecification[]): PaintChange[] {
  if (from.length !== to.length) throw new Error("Basemap palette changed layer count");
  const changes: PaintChange[] = [];
  for (let i=0;i<from.length;i++) {
    const {paint: oldPaint, ...oldStructure}=from[i]!;
    const {paint: newPaint, ...newStructure}=to[i]!;
    if(JSON.stringify(oldStructure)!==JSON.stringify(newStructure)) throw new Error("Basemap palette changed layer structure");
    const old=oldPaint as Record<string,unknown>|undefined, next=newPaint as Record<string,unknown>|undefined;
    for(const key of new Set([...Object.keys(old??{}),...Object.keys(next??{})])) {
      const previous=old?.[key]??null, value=next?.[key]??null;
      if(JSON.stringify(previous)!==JSON.stringify(value)) changes.push({id:from[i]!.id,key,previous,next:value});
    }
  }
  return changes;
}
