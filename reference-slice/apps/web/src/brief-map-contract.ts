// Only the identified existing local fixture is eligible for a printed map.
export type SnapshotBounds = [number, number, number, number];
export const BRIEF_FIXTURE_BOUNDS: SnapshotBounds = [10.98, 59.93, 11.12, 59.99];
export const BRIEF_FIXTURE_CREDIT = "Data © OpenStreetMap contributors — https://www.openstreetmap.org/copyright — ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/). Protomaps Basemap v4.15.2, build 20261130; Natural Earth (public domain).";
export type BriefMapSnapshot = {image: string; bounds: SnapshotBounds} | {reason: "empty" | "outside" | "missing" | "render"};

export function insideBriefFixture(bounds: SnapshotBounds): boolean {
  const [w,s,e,n] = bounds;
  const [fw,fs,fe,fn] = BRIEF_FIXTURE_BOUNDS;
  return bounds.every(Number.isFinite) && w <= e && s <= n && w >= fw && s >= fs && e <= fe && n <= fn;
}
export const BRIEF_MAP_WIDTH = 800;
export const BRIEF_MAP_HEIGHT = 500;

export function snapshotCoversRecords(viewport: SnapshotBounds, records: SnapshotBounds): boolean {
  return insideBriefFixture(viewport) && insideBriefFixture(records) &&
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
