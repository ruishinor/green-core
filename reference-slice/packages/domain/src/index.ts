// @gc/domain — shared, framework-free domain model for Green Core.
// Used by the web client, the server and the tests. Keep this package free of
// browser, Node or database imports so it can run everywhere.
import { z } from "zod";

// ---------- Geometry (GeoJSON, WGS84 lon/lat, RFC 7946) ----------
const Position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).rest(z.number());
const Ring = z.array(Position).min(4).refine((ring) => {
  const first = ring[0], last = ring[ring.length - 1];
  return !!first && !!last && first.length === last.length && first.every((n, i) => n === last[i]);
}, "polygon ring must be closed");
export const Geometry = z.discriminatedUnion("type", [
  z.object({ type: z.literal("Point"), coordinates: Position }),
  z.object({ type: z.literal("LineString"), coordinates: z.array(Position).min(2) }),
  z.object({ type: z.literal("Polygon"), coordinates: z.array(Ring).min(1) }),
  z.object({ type: z.literal("MultiPolygon"), coordinates: z.array(z.array(Ring).min(1)).min(1) }),
]);
export type Geometry = z.infer<typeof Geometry>;

// ---------- Item: the one user-authored record type ----------
// Orthogonal axes (see Volume 06): kind, verification, sourceType, workStatus.
export const ItemKind = z.enum(["area", "line", "point", "note", "task", "resource"]);
export const Verification = z.enum(["unverified", "confirmed", "disputed", "retracted"]);
export const SourceType = z.enum(["own_observation", "reported_by_other", "external_feed", "inferred", "plan"]);
export const WorkStatus = z.enum(["none", "open", "in_progress", "done", "cancelled"]);

export const Style = z.object({
  fill: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  fillOpacity: z.number().min(0).max(1),
  stroke: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  strokeWidth: z.number().int().min(1).max(12),
});
export type Style = z.infer<typeof Style>;
export const DEFAULT_STYLE: Style = { fill: "#d9480f", fillOpacity: 0.3, stroke: "#d9480f", strokeWidth: 2 };

/** Fields a user can change. Every patch op touches a subset of these. */
export const ItemFields = z.object({
  kind: ItemKind,
  geometry: Geometry.nullable(),
  title: z.string().max(200),
  note: z.string().max(20_000),
  style: Style,
  verification: Verification,
  sourceType: SourceType,
  workStatus: WorkStatus,
  observedAt: z.iso.datetime({ offset: true }).nullable(),
  validUntil: z.iso.datetime({ offset: true }).nullable(),
  referenceName: z.string().trim().min(1).max(120).refine(s=>!/[\u0000-\u001f\u007f]/u.test(s)).nullable().optional(),
  // Optional for exact compatibility with existing stored items and operations.
  relatedItemId: z.uuid().nullable().optional(),
  priority: z.enum(["low", "normal", "high"]).nullable().optional(),
  dueAt: z.iso.datetime({ offset: true }).nullable().optional(),
  prerequisiteTaskIds: z.array(z.uuid()).max(20).refine(ids => new Set(ids).size === ids.length, "duplicate prerequisite").optional(),
  // Manual order (handbook D-05): a fractional-index key; absent until the person reorders.
  sortKey: z.string().regex(/^[0-9A-Za-z]{1,64}$/).nullable().optional(),
  // Where a map item is, in words ("Storgata 1"), chosen by the person (handbook D-06, WP-D2). Not a verified address.
  locationLabel: z.string().trim().min(1).max(200).refine(s=>!/[\u0000-\u001f\u007f]/u.test(s)).nullable().optional(),
  // Where a copy on the personal map came from, in words the person can change or remove ("Vaktlag · 5. des.
  // 2026", A35). Private to this device: no group id, no person, no live link; never shared.
  copiedFrom: z.string().trim().min(1).max(200).refine(s=>!/[\u0000-\u001f\u007f]/u.test(s)).nullable().optional(),
  waypointNames: z.array(z.object({position:Position,name:z.string().min(1).max(80).refine(s=>s===s.trim()&&!/[\u0000-\u001f\u007f]/.test(s),"invalid waypoint name")})).max(100).optional(),
});
export type ItemFields = z.infer<typeof ItemFields>;
export const FIELD_NAMES = Object.keys(ItemFields.shape) as (keyof ItemFields)[];
// Planning fields that never copy into a group by themselves. Since GC-ADR-005 A20 a group's map may
// carry its own priority, deadline, place name, stop names and links (GROUP_PLANNING_FIELDS); only the
// manual order and the personal reference stay personal (PERSONAL_ONLY_FIELDS).
export const PERSONAL_PLANNING_FIELDS = ["relatedItemId", "priority", "dueAt", "prerequisiteTaskIds", "waypointNames", "referenceName", "sortKey", "locationLabel", "copiedFrom"] as const;
/** Refused in a shared workspace: a personal reference, the personal manual order (no shared order rule, WP-C3)
 * and where a personal copy came from (A35). */
export const PERSONAL_ONLY_FIELDS = ["referenceName", "sortKey", "copiedFrom"] as const satisfies readonly (typeof PERSONAL_PLANNING_FIELDS[number])[];
/** References to other records. In a group they must name records of the same group (checked by the server). */
export const GROUP_REFERENCE_FIELDS = ["relatedItemId", "prerequisiteTaskIds"] as const satisfies readonly (typeof PERSONAL_PLANNING_FIELDS[number])[];
/** Planning fields a group's map may hold: set there directly, or included on purpose when a copy is shared. */
export const GROUP_PLANNING_FIELDS = ["priority", "dueAt", "locationLabel", "waypointNames", ...GROUP_REFERENCE_FIELDS] as const;
export const isPersonalOnlyField = (key: string) => (PERSONAL_ONLY_FIELDS as readonly string[]).includes(key);
export type WaypointName = NonNullable<ItemFields["waypointNames"]>[number];
export const positionKey = (position: readonly number[]) => JSON.stringify(position);
export function waypointName(fields: Pick<ItemFields,"waypointNames">, position: readonly number[]): string | undefined {
  return fields.waypointNames?.find(entry=>positionKey(entry.position)===positionKey(position))?.name;
}
// Names are annotations of exact unique positions, not array indices. A
// geometry edit may not silently move or drop an annotation.
export function assertWaypointNames(fields: Pick<ItemFields,"kind"|"geometry"|"waypointNames">): void {
  if (fields.waypointNames===undefined) return;
  if (fields.kind!=="line"||fields.geometry?.type!=="LineString") throw Error("Waypoint names require a line");
  const counts=new Map<string,number>();
  for(const position of fields.geometry.coordinates){const key=positionKey(position);counts.set(key,(counts.get(key)??0)+1);}
  const seen=new Set<string>();
  for(const entry of fields.waypointNames){
    const key=positionKey(entry.position);
    if(counts.get(key)!==1||seen.has(key))throw Error("Waypoint name requires a unique existing position");
    seen.add(key);
  }
}

export const Item = ItemFields.extend({
  id: z.uuid(),
  workspaceId: z.uuid(),
  version: z.number().int().min(0), // server-assigned; 0 = never synced
  deleted: z.boolean(),
  createdBy: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  updatedBy: z.string(),
  updatedAt: z.iso.datetime({ offset: true }),
});
export type Item = z.infer<typeof Item>;

export function newItemFields(kind: z.infer<typeof ItemKind>, geometry: Geometry | null, style: Style = DEFAULT_STYLE): ItemFields {
  return { kind, geometry, title: "", note: "", style, verification: "unverified",
    sourceType: kind === "task" ? "plan" : "own_observation", workStatus: kind === "task" ? "open" : "none",
    observedAt: null, validUntil: null };
}

export const PERSONAL_WORKSPACE_ID = "00000000-0000-4000-8000-000000000001";

// ---------- Operations (the sync unit) ----------
// An op is an intention recorded on the client, sent to the server, and applied
// at most once (opId is the idempotency key).
export const Op = z.discriminatedUnion("type", [
  z.object({ type: z.literal("create"), opId: z.uuid(), replicaId: z.uuid().optional(), itemId: z.uuid(), fields: ItemFields, clientTime: z.iso.datetime({ offset: true }) }),
  z.object({ type: z.literal("patch"), opId: z.uuid(), replicaId: z.uuid().optional(), itemId: z.uuid(), baseVersion: z.number().int().min(0),
    fields: ItemFields.partial().refine((f) => Object.keys(f).length > 0, "empty patch"), clientTime: z.iso.datetime({ offset: true }) }),
  z.object({ type: z.literal("delete"), opId: z.uuid(), replicaId: z.uuid().optional(), itemId: z.uuid(), baseVersion: z.number().int().min(0), clientTime: z.iso.datetime({ offset: true }) }),
]);
export type Op = z.infer<typeof Op>;

export const PushRequest = z.object({ ops: z.array(Op).min(1).max(500) });
const PositiveVersion = z.number().int().positive();
const PositiveSeq = z.number().int().positive();
export const OpResult = z.discriminatedUnion("status", [
  z.object({ opId: z.uuid(), status: z.literal("applied"), version: PositiveVersion, seq: PositiveSeq }),
  z.object({ opId: z.uuid(), status: z.literal("duplicate"), version: PositiveVersion, seq: PositiveSeq }),
  z.object({ opId: z.uuid(), status: z.literal("conflict"), conflictId: z.uuid(), conflictingFields: z.array(z.string()).min(1), serverVersion: PositiveVersion }),
  z.object({ opId: z.uuid(), status: z.literal("rejected"), reason: z.string().min(1) }),
]);
export type OpResult = z.infer<typeof OpResult>;
export const PushResponse = z.object({ results: z.array(OpResult).max(500) });
export const PullResponse = z.object({
  items: z.array(Item.extend({ version: PositiveVersion, seq: PositiveSeq })).max(500),
  cursor: z.number().int().min(0), more: z.boolean(),
});

/**
 * Field-level conflict rule (pure, shared by server and tests).
 * fieldVersions[field] = item version at which that field last changed; fieldActors[field] = who changed it.
 * A stale edit conflicts unless the last field writer was the same authenticated actor
 * AND the same replica. Two explicitly legacy (untagged) operations retain the historical
 * actor-only rule; tagged and untagged operations never share that exception.
 * Replica identity is a causality hint, not a credential.
 */
export function conflictingFields(patchFields: string[], baseVersion: number, fieldVersions: Record<string, number>,
  fieldActors: Record<string, string> = {}, actor?: string,
  fieldReplicas: Record<string, string> = {}, replicaId?: string): string[] {
  return patchFields.filter((f) => (fieldVersions[f] ?? 0) > baseVersion &&
    (actor === undefined || fieldActors[f] !== actor || fieldReplicas[f] !== replicaId));
}

// ---------- Workspace roles (adapted in spirit from CoMapeo's role model; no code copied) ----------
export const Role = z.enum(["owner", "coordinator", "member", "viewer"]);
export type Role = z.infer<typeof Role>;
/** Viewers are read-only. Members, coordinators and owners may write shared items.
 * (A stricter "members edit only their own items" policy is a workspace setting
 * deferred to WP-08.x; see Volume 08.) */
export function canWrite(role: Role): boolean {
  return role !== "viewer";
}
export function canManageMembers(role: Role): boolean {
  return role === "owner" || role === "coordinator";
}
export * from "./comm.ts";

/**
 * The fields of a personal item that may be copied into a shared workspace when the person deliberately
 * shares it (shared-content milestone, docs/10-roadmap/shared-content-milestone.md). Personal planning
 * fields stay behind: shared workspaces refuse them until shared ordering is agreed (WP-C3). The copy is
 * a new item in the group; the personal original is not moved, linked or changed.
 */
export const SHAREABLE_FIELDS = ["kind", "geometry", "title", "note", "style", "verification", "sourceType", "workStatus", "observedAt", "validUntil"] as const satisfies readonly (keyof ItemFields)[];
export function shareableFields(fields: ItemFields): Pick<ItemFields, typeof SHAREABLE_FIELDS[number]> {
  return Object.fromEntries(SHAREABLE_FIELDS.map(k => [k, structuredClone(fields[k])])) as Pick<ItemFields, typeof SHAREABLE_FIELDS[number]>;
}

/** Values the person sees in the share preview and may leave out of a copy (one switch each). */
export const SHARE_OPTIONAL_FIELDS = ["note", "priority", "dueAt", "locationLabel", "waypointNames"] as const satisfies readonly (keyof ItemFields)[];
export type ShareOptionalField = typeof SHARE_OPTIONAL_FIELDS[number];
const isSet = (v: unknown) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0);

/**
 * The exact fields of one shared copy (GC-ADR-005 A20). `shareableFields()`, plus the optional values the
 * person kept in the preview, plus links translated to the copies made in the same share: a link to
 * something that is not shared with it is left out, never sent as a personal identifier. The personal
 * reference and manual order never come along.
 */
export function sharedCopyFields(fields: ItemFields, options: { exclude?: Iterable<ShareOptionalField>; copyId?: (personalId: string) => string | undefined } = {}): ItemFields {
  const exclude = new Set(options.exclude ?? []);
  const out: Record<string, unknown> = shareableFields(fields);
  if (exclude.has("note")) out.note = "";
  const task = fields.kind === "task", line = fields.kind === "line" && fields.geometry?.type === "LineString";
  if (task && !exclude.has("priority") && isSet(fields.priority)) out.priority = fields.priority;
  if (task && !exclude.has("dueAt") && isSet(fields.dueAt)) out.dueAt = fields.dueAt;
  if (fields.geometry && !exclude.has("locationLabel") && isSet(fields.locationLabel)) out.locationLabel = fields.locationLabel;
  if (line && !exclude.has("waypointNames") && isSet(fields.waypointNames)) out.waypointNames = structuredClone(fields.waypointNames);
  if (task && options.copyId) {
    const related = fields.relatedItemId ? options.copyId(fields.relatedItemId) : undefined;
    if (related) out.relatedItemId = related;
    const prerequisites = (fields.prerequisiteTaskIds ?? []).map(id => options.copyId!(id)).filter((id): id is string => !!id);
    if (prerequisites.length) out.prerequisiteTaskIds = [...new Set(prerequisites)];
  }
  const parsed = ItemFields.parse(out);
  assertWaypointNames(parsed);
  return parsed;
}
