// The runtime and publication checks use the same pinned test-fixture manifest.
import manifest from "../../../test-assets/basemap/manifest.json";
import { verifiedPackBytes } from "./offline-pack.ts";

export const BASEMAP_CACHE = `gc-basemaps-v2-${manifest.sha256}`;
export const LEGACY_BASEMAP_CACHE = "gc-basemaps-v1";
export const BASEMAP_PATH = `/basemap/${manifest.filename}`;

export const FIXTURE_IDENTITY = {size:manifest.size,sha256:manifest.sha256};
export async function matchesBasemap(response: Response): Promise<boolean> {
  return (await verifiedPackBytes(response,FIXTURE_IDENTITY)) !== null;
}
