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
export function validBriefPng(value: string): boolean {
  return value.length <= 4_000_000 && /^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(value);
}
