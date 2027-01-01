import { AreaError, type Point } from "./area.ts";
import { requestBlob } from "./request.ts";

// A point query to the public project catalogue. No imagery exports, API
// keys or tile URLs. The ordinary viewer handles the chosen project.
const api = "https://backend-api.klienter-prod-k8s2.norgeibilder.no/projects";
export type Project = {
  id: number;
  name: string;
  type: "ortho" | "infrared" | "satellite" | "rectified" | "temporary" | "other";
  date?: string;
  metres?: number;
};
function projectType(code: unknown): Project["type"] {
  // Product groups used in the Norge i bilder viewer, 1 January 2027.
  if (code === 6) return "satellite";
  if (code === 7) return "infrared";
  if (code === 8) return "rectified";
  if (code === 12) return "temporary";
  return typeof code === "number" && [1,2,3,4,5,9,10,11].includes(code) ? "ortho" : "other";
}
function projectDate(photo: unknown, year: unknown) {
  // photoDate is a local catalogue day, without a time zone. A project's
  // publication, change or download timestamp cannot date the photograph.
  if (typeof photo !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(photo)) return;
  const d = photo.slice(0,10);
  if (!Number.isFinite(Date.parse(d)) || new Date(d).toISOString().slice(0,10) !== d ||
      d < "1800-01-01" || d > new Date().toISOString().slice(0,10) || year != null && year !== Number(d.slice(0,4))) return;
  return d;
}

export function readProjects(value: unknown): Project[] {
  const rows = (value as { projects?: unknown })?.projects;
  if (!Array.isArray(rows) || rows.length > 500) throw new AreaError("invalid");
  const ids = new Set<number>();
  const projects: Project[] = [];
  for (const row of rows) {
    const id = row?.projectId, name = row?.projectName;
    if (!Number.isSafeInteger(id) || id <= 0 || ids.has(id) ||
        typeof name !== "string" || !name.trim() || name.length > 160 || /[\u0000-\u001f<>]/.test(name))
      throw new AreaError("invalid");
    ids.add(id);
    const meta = row.metadata;
    const pixel = meta?.pixelSize;
    projects.push({
      id, name: name.trim(), type: projectType(meta?.orthophotoType),
      date: projectDate(meta?.photoDate, meta?.year),
      metres: Number.isFinite(pixel) && pixel > 0 && pixel <= 100 ? pixel : undefined,
    });
  }
  // Default to the most recent dated orthophoto. Keep coincident flights
  // and other product types available, with their original project names.
  return projects.sort((a,b) => Number(b.type === "ortho") - Number(a.type === "ortho")
    || (b.date ?? "").localeCompare(a.date ?? "")
    || (a.metres ?? Infinity) - (b.metres ?? Infinity) || a.id - b.id);
}

// A later regional flight can have a coarser grid than the local survey.
// Compare only dated orthophotos, at the precision shown in the selector.
// readProjects already orders tied grids by the more recent date first.
export function finerInYear(projects: Project[], first: Project) {
  if (first.type !== "ortho" || !first.metres || !first.date) return;
  const year = first.date.slice(0, 4);
  let best = Number(first.metres.toPrecision(4));
  let choice: Project | undefined;
  for (const candidate of projects) {
    if (candidate.type !== "ortho" || !candidate.metres || candidate.date?.slice(0, 4) !== year) continue;
    const grid = Number(candidate.metres.toPrecision(4));
    if (grid < best) {
      choice = candidate;
      best = grid;
    }
  }
  return choice;
}

export async function projectsAt(center: Point, signal: AbortSignal) {
  const [x,y] = center;
  if (!(x >= 3 && x <= 33 && y >= 57 && y <= 72)) throw new AreaError("outside");
  const data = await requestBlob(api, signal, 512 * 1024, { query: {
    geometry: { type: "Point", coordinates: center }, inputWkid: 4326, outputWkid: 4326,
    returnGeometry: false, returnMetadata: true, stopOnCover: false,
  } });
  if (!data.type.startsWith("application/json")) throw new AreaError("invalid");
  return readProjects(JSON.parse(await data.text()));
}
