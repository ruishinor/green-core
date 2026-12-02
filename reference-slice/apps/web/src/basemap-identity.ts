// The runtime and publication checks use the same pinned test-fixture manifest.
import manifest from "../../../test-assets/basemap/manifest.json";

export const BASEMAP_CACHE = `gc-basemaps-v2-${manifest.sha256}`;
export const LEGACY_BASEMAP_CACHE = "gc-basemaps-v1";
export const BASEMAP_PATH = `/basemap/${manifest.filename}`;

export async function matchesBasemap(response: Response): Promise<boolean> {
  if (response.status !== 200) return false;
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== manifest.size) return false;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  return hex === manifest.sha256;
}
