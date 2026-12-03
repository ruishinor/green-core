// Only a trusted, build-eligible regional identity can supply a printed map.
import { FIXTURE_REGION, type OfflineRegion } from "./region-catalog.ts";
export type SnapshotBounds = [number, number, number, number];
export const BRIEF_FIXTURE_BOUNDS: SnapshotBounds = [...FIXTURE_REGION.bounds];
export const BRIEF_FIXTURE_CREDIT = FIXTURE_REGION.credit;
export type BriefMapSnapshot = {image: string; bounds: SnapshotBounds; regionId: OfflineRegion["id"]} | {reason: "empty" | "outside" | "missing" | "render"};

export function insideBriefCoverage(bounds: SnapshotBounds, coverage: readonly [number,number,number,number]): boolean {
  const [w,s,e,n] = bounds;
  const [fw,fs,fe,fn] = coverage;
  return bounds.every(Number.isFinite) && w <= e && s <= n && w >= fw && s >= fs && e <= fe && n <= fn;
}
export function insideBriefFixture(bounds:SnapshotBounds):boolean { return insideBriefCoverage(bounds,FIXTURE_REGION.bounds); }
export const BRIEF_MAP_WIDTH = 800;
export const BRIEF_MAP_HEIGHT = 500;

export function snapshotCoversRecords(viewport: SnapshotBounds, records: SnapshotBounds, coverage: readonly [number,number,number,number] = FIXTURE_REGION.bounds): boolean {
  return insideBriefCoverage(viewport,coverage) && insideBriefCoverage(records,coverage) &&
    viewport[0] < viewport[2] && viewport[1] < viewport[3] &&
    viewport[0] <= records[0] && viewport[1] <= records[1] &&
    viewport[2] >= records[2] && viewport[3] >= records[3];
}

// Bounded encoding and PNG signature/IHDR check, not a full PNG decoder.
// Browser integration must additionally prove that the image decodes.
export function validBriefPng(value: string): boolean {
  const prefix = "data:image/png;base64,";
  if (value.length > 4_000_000 || !value.startsWith(prefix)) return false;
  const encoded = value.slice(prefix.length);
  if (encoded.length < 44 || encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) return false;
  try {
    const h = atob(encoded.slice(0,32));
    const bytes = Array.from(h, c => c.charCodeAt(0));
    const signature = [137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82];
    const u32 = (offset: number) => bytes.slice(offset,offset+4).reduce((n,b)=>n*256+b,0);
    return signature.every((b,i)=>bytes[i]===b) &&
      u32(16)===BRIEF_MAP_WIDTH && u32(20)===BRIEF_MAP_HEIGHT;
  } catch { return false; }
}
