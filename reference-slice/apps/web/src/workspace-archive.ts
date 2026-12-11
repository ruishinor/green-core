import { isExerciseDatabase, journalNamespace } from "./workspace-mode.ts";
import { validWorkspaceName, WORKSPACE_NAME_KEY } from "./workspace-name.ts";
import { scopedDraftKeys } from "./draft-journal.ts";
// Versioned recovery of the current *local-only* personal workspace.
// Never import shared state, attempted operations, credentials or sync cursors.
import { Item as ItemSchema, ItemFields, Op as OpSchema, Style as StyleSchema, PERSONAL_WORKSPACE_ID, assertWaypointNames, type Style } from "@gc/domain";
import type { GreenCoreDB, LocalItem, OutboxEntry, PersonalTemplate } from "./local-db.ts";
import { PersonalTemplateSchema, MAX_TEMPLATES } from "./personal-templates.ts";
import {assertTaskGraph,hasSchedule} from "./task-planning.ts";

export { PERSONAL_WORKSPACE_ID };
const ACTOR = "local-user";
export const PERSONAL_ARCHIVE_FORMAT = "green-core/personal-local@1";
export const PERSONAL_LINK_ARCHIVE_FORMAT = "green-core/personal-local@2";
export const PERSONAL_PLAN_ARCHIVE_FORMAT = "green-core/personal-local@3";
export const PERSONAL_WAYPOINT_ARCHIVE_FORMAT = "green-core/personal-local@4";
export const PERSONAL_NAMED_ARCHIVE_FORMAT = "green-core/personal-local@5";
export const PERSONAL_REFERENCE_ARCHIVE_FORMAT="green-core/personal-local@6";
// @7 adds the manual task order (sortKey, handbook D-05). Older versions reject it rather than drop the order.
export const PERSONAL_ORDER_ARCHIVE_FORMAT="green-core/personal-local@7";
export const EXERCISE_ORDER_ARCHIVE_FORMAT="green-core/exercise-local@4";
// @8 adds personal templates (handbook Part 5, WP-C4). Their private place and contact links stay on the device.
export const PERSONAL_TEMPLATE_ARCHIVE_FORMAT="green-core/personal-local@8";
// @9 adds the location label on map items (handbook WP-D2). Older versions reject it.
export const PERSONAL_LOCATION_ARCHIVE_FORMAT="green-core/personal-local@9";
// @10 adds where a copy came from (copiedFrom, GC-ADR-005 A35). Older versions reject it.
export const PERSONAL_ORIGIN_ARCHIVE_FORMAT="green-core/personal-local@10";
const PERSONAL_FORMATS=[PERSONAL_ARCHIVE_FORMAT,PERSONAL_LINK_ARCHIVE_FORMAT,PERSONAL_PLAN_ARCHIVE_FORMAT,PERSONAL_WAYPOINT_ARCHIVE_FORMAT,PERSONAL_NAMED_ARCHIVE_FORMAT,PERSONAL_REFERENCE_ARCHIVE_FORMAT,PERSONAL_ORDER_ARCHIVE_FORMAT,PERSONAL_TEMPLATE_ARCHIVE_FORMAT,PERSONAL_LOCATION_ARCHIVE_FORMAT,PERSONAL_ORIGIN_ARCHIVE_FORMAT] as const;
/** 1 for @1 … 7 for @7; 0 for anything else. Each version accepts everything the earlier ones did. */
const level=(format:unknown)=>PERSONAL_FORMATS.indexOf(format as never)+1;
export const EXERCISE_REFERENCE_ARCHIVE_FORMAT="green-core/exercise-local@3";
export const MAX_ARCHIVE_BYTES = 10 * 1024 * 1024;
export const EXERCISE_ARCHIVE_FORMAT = "green-core/exercise-local@1";
export const EXERCISE_WAYPOINT_ARCHIVE_FORMAT = "green-core/exercise-local@2";
const MAX_ITEMS = 5000;

type PersonalArchive = {
  format: typeof PERSONAL_FORMATS[number];
  workspaceName?:string;
  archivedAt: string;
  items: LocalItem[];
  outbox: OutboxEntry[];
  lastStyle: Style | null;
  templates?: PersonalTemplate[];
};

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => same(v, b[i]));
  }
  if (record(a) && record(b)) {
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length &&
      keys.every(k => Object.hasOwn(b, k) && same(a[k], b[k]));
  }
  return false;
}

function exact<T>(raw: unknown, parsed: T): T {
  if (!same(raw, parsed)) throw new Error("Archive contains unexpected or changed fields");
  return parsed;
}

function iso(v: unknown): v is string {
  if (typeof v !== "string") return false;
  const d = new Date(v);
  return Number.isFinite(d.getTime()) && d.toISOString() === v;
}

function parseArchive(text: string): PersonalArchive {
  if (text.length > MAX_ARCHIVE_BYTES || new TextEncoder().encode(text).length > MAX_ARCHIVE_BYTES)
    throw new Error("Archive exceeds size limit");
  const raw: unknown = JSON.parse(text);
  if (!record(raw) || !level(raw.format) || !iso(raw.archivedAt) ||
      !Array.isArray(raw.items) || !Array.isArray(raw.outbox) ||
      raw.items.length > MAX_ITEMS || raw.outbox.length > 2 * MAX_ITEMS)
    throw new Error("Unsupported or invalid personal archive");

  const items: LocalItem[] = raw.items.map((v: unknown) => {
    if (!record(v)) throw new Error("Invalid item");
    const { syncState, ...fields } = v;
    const item = exact(fields, ItemSchema.parse(fields));
    const version=level(raw.format);
    if (Object.hasOwn(fields, "relatedItemId") && (version < 2 || item.kind !== "task" || item.relatedItemId === item.id))
      throw new Error("Invalid or unsupported personal task link");
    if(hasSchedule(item)&&(version<3||item.kind!=="task"))throw new Error("Invalid or unsupported task planning fields");
    if(Object.hasOwn(fields,"waypointNames")&&version<4)throw Error("Unsupported named waypoints");
    if(Object.hasOwn(fields,"referenceName")&&version<6)throw Error("Unsupported reference name");
    if(Object.hasOwn(fields,"sortKey")&&version<7)throw Error("Unsupported manual order");
    if(Object.hasOwn(fields,"locationLabel")&&(version<9||!item.geometry))throw Error("Unsupported location label");
    if(Object.hasOwn(fields,"copiedFrom")&&version<10)throw Error("Unsupported copy origin");
    assertWaypointNames(item);
    if (item.workspaceId !== PERSONAL_WORKSPACE_ID || item.version !== 0 ||
        item.createdBy !== ACTOR || item.updatedBy !== ACTOR || syncState !== "pending")
      throw new Error("Only never-synced personal items can be restored");
    return { ...item, syncState: "pending" };
  });
  const byId = new Map(items.map(i => [i.id, i]));
  if (byId.size !== items.length) throw new Error("Duplicate item identity");
  for (const item of items) {
    const target = item.relatedItemId ? byId.get(item.relatedItemId) : undefined;
    if (target && target.kind === "task") throw new Error("Task links cannot target tasks");
    // Missing/deleted targets remain unresolved, not silently rewritten.
  }

  assertTaskGraph(items);
  const outbox: OutboxEntry[] = raw.outbox.map((v: unknown) => {
    if (!record(v) || v.workspaceId !== PERSONAL_WORKSPACE_ID || v.attempts !== 0 || !iso(v.createdAt))
      throw new Error("Only unsent personal operations can be restored");
    const op = exact(v.op, OpSchema.parse(v.op));
    if (v.opId !== op.opId || !byId.has(op.itemId) || op.replicaId !== undefined || op.type === "patch" ||
        (op.type === "delete" && op.baseVersion !== 0))
      throw new Error("Invalid personal operation");
    return exact(v, { opId: op.opId, workspaceId: PERSONAL_WORKSPACE_ID, op, createdAt: v.createdAt, attempts: 0 });
  });
  if (new Set(outbox.map(e => e.opId)).size !== outbox.length)
    throw new Error("Duplicate operation identity");

  const groups = new Map<string, OutboxEntry[]>();
  for (const entry of outbox) {
    const list = groups.get(entry.op.itemId) ?? [];
    list.push(entry);
    groups.set(entry.op.itemId, list);
  }
  for (const item of items) {
    const entries = groups.get(item.id) ?? [];
    const creates = entries.filter(e => e.op.type === "create");
    const deletes = entries.filter(e => e.op.type === "delete");
    const create = creates[0];
    if (creates.length !== 1 || !create || create.op.type !== "create" ||
        deletes.length !== (item.deleted ? 1 : 0) ||
        !same(create.op.fields, ItemFields.parse(item)))
      throw new Error("Personal item and pending operations do not agree");
  }

  const lastStyle = raw.lastStyle === null ? null : exact(raw.lastStyle, StyleSchema.parse(raw.lastStyle));
  const version=level(raw.format);
  let templates: PersonalTemplate[] | undefined;
  if (Object.hasOwn(raw, "templates")) {
    if (version < 8 || !Array.isArray(raw.templates) || !raw.templates.length || raw.templates.length > MAX_TEMPLATES) throw Error("Unsupported or invalid templates");
    templates = raw.templates.map((v: unknown) => {
      const parsed = exact(v, PersonalTemplateSchema.parse(v));
      if (parsed.entries.some(e => e.privateRef !== undefined || e.contactRefs !== undefined)) throw Error("Archive cannot contain private template links");
      return parsed;
    });
    if (new Set(templates.map(t => t.id)).size !== templates.length) throw Error("Duplicate template identity");
  }
  if((version===5||(version>=6&&Object.hasOwn(raw,"workspaceName")))&&!validWorkspaceName(raw.workspaceName))throw Error("Invalid archive workspace name");
  return exact(raw, { format: raw.format as PersonalArchive["format"], archivedAt: raw.archivedAt, items, outbox, lastStyle,...(version>=5&&Object.hasOwn(raw,"workspaceName")?{workspaceName:raw.workspaceName as string}:{}),...(templates?{templates}:{}) });
}

/** Read committed rows and pending operations from one consistent database snapshot. */
export async function exportPersonalArchive(db: GreenCoreDB): Promise<string> {
  if (isExerciseDatabase(db.name)) throw new Error("Exercise archive is not supported");
  return JSON.stringify(await snapshotLocal(db));
}
async function snapshotLocal(db: GreenCoreDB): Promise<PersonalArchive> {
  const snapshot = await db.transaction("r", [db.items, db.outbox, db.meta, db.recovery, db.templates], async () => {
    if (await db.recovery.count()) throw new Error("Shared recovery records are not supported by personal archive");
    if (await db.items.count() > MAX_ITEMS || await db.outbox.count() > 2 * MAX_ITEMS)
      throw new Error("Personal archive exceeds record limit");
    const items = await db.items.toArray();
    if (items.some(item => item.workspaceId !== PERSONAL_WORKSPACE_ID))
      throw new Error("Only never-synced personal items can be exported");
    const meta = await db.meta.toArray();
    if (meta.some(m => m.key !== "lastStyle" && (m.key!==WORKSPACE_NAME_KEY||isExerciseDatabase(db.name))))
      throw new Error("Unsupported local metadata; cannot guarantee recovery");
    const name=meta.find(m=>m.key===WORKSPACE_NAME_KEY)?.value;
    if(name!==undefined&&!validWorkspaceName(name))throw Error("Invalid workspace name");
    // Templates go into the archive without their device-only place and contact links (O-4).
    const templates = (await db.templates.toArray()).map(({ entries, ...t }) => ({ ...t,
      entries: entries.map(({ privateRef: _p, contactRefs: _c, ...entry }) => entry) }));
    if (templates.length && isExerciseDatabase(db.name)) throw Error("Exercise archive cannot contain personal templates");
    return {
      format: items.some(i=>Object.hasOwn(i,"copiedFrom")) ? PERSONAL_ORIGIN_ARCHIVE_FORMAT : items.some(i=>Object.hasOwn(i,"locationLabel")) ? PERSONAL_LOCATION_ARCHIVE_FORMAT : templates.length ? PERSONAL_TEMPLATE_ARCHIVE_FORMAT : items.some(i=>Object.hasOwn(i,"sortKey"))?PERSONAL_ORDER_ARCHIVE_FORMAT:items.some(i=>Object.hasOwn(i,"referenceName"))?PERSONAL_REFERENCE_ARCHIVE_FORMAT:name!==undefined?PERSONAL_NAMED_ARCHIVE_FORMAT:items.some(i=>Object.hasOwn(i,"waypointNames")) ? PERSONAL_WAYPOINT_ARCHIVE_FORMAT : items.some(hasSchedule) ? PERSONAL_PLAN_ARCHIVE_FORMAT : items.some(i => Object.hasOwn(i, "relatedItemId")) ? PERSONAL_LINK_ARCHIVE_FORMAT : PERSONAL_ARCHIVE_FORMAT,
      archivedAt: new Date().toISOString(),
      items,
      outbox: await db.outbox.toArray(),
      lastStyle: meta.find(m=>m.key==="lastStyle")?.value ?? null,
      ...(name!==undefined?{workspaceName:name}:{}),
      ...(templates.length?{templates}:{}),
    };
  });
  return parseArchive(JSON.stringify(snapshot));
}

/** Validate first, then restore atomically into a completely empty local database.
 * Never delete, merge or overwrite existing data. A malformed input changes nothing.
 */
/** Why a personal restore was refused, so the person can be told what to do. Nothing is written in either case. */
export class ArchiveRestoreError extends Error {
  constructor(readonly reason: "not-empty" | "invalid", message: string) { super(message); }
}
export async function restorePersonalArchive(db: GreenCoreDB, text: string): Promise<void> {
  if (isExerciseDatabase(db.name)) throw new Error("Exercise archive is not supported");
  let snapshot: PersonalArchive;
  try { snapshot = parseArchive(text); }
  catch (error) { throw new ArchiveRestoreError("invalid", error instanceof Error ? error.message : "Invalid archive"); }
  return restoreLocal(db, snapshot);
}
async function restoreLocal(db: GreenCoreDB, snapshot: PersonalArchive): Promise<void> {
  await db.transaction("rw", [db.items, db.outbox, db.meta, db.recovery, db.templates], async () => {
    if (await db.items.count() || await db.outbox.count() || await db.meta.count() || await db.recovery.count() || await db.templates.count())
      throw new ArchiveRestoreError("not-empty", "Restore requires an empty local database");
    await db.items.bulkAdd(snapshot.items);
    await db.outbox.bulkAdd(snapshot.outbox);
    if (snapshot.lastStyle !== null)
      await db.meta.add({ key: "lastStyle", value: snapshot.lastStyle });
    if(snapshot.workspaceName)await db.meta.add({key:WORKSPACE_NAME_KEY,value:snapshot.workspaceName});
    if(snapshot.templates)await db.templates.bulkAdd(snapshot.templates);
  });
}


// Recovery format is intentionally distinct from normal personal archives.
// This is a safeguard against accidental import, not encryption or protection
// against a person deliberately rewriting an exported file.
function parseExerciseArchive(text: string): PersonalArchive {
  if (text.length > MAX_ARCHIVE_BYTES || new TextEncoder().encode(text).length > MAX_ARCHIVE_BYTES)
    throw new Error("Archive exceeds size limit");
  const raw: unknown = JSON.parse(text);
  if (!record(raw) || (raw.format !== EXERCISE_ARCHIVE_FORMAT && raw.format !== EXERCISE_WAYPOINT_ARCHIVE_FORMAT && raw.format!==EXERCISE_REFERENCE_ARCHIVE_FORMAT && raw.format!==EXERCISE_ORDER_ARCHIVE_FORMAT)) throw new Error("Invalid exercise archive");
  const snapshot = parseArchive(JSON.stringify({ ...raw, format: raw.format===EXERCISE_ORDER_ARCHIVE_FORMAT ? PERSONAL_ORDER_ARCHIVE_FORMAT : raw.format===EXERCISE_REFERENCE_ARCHIVE_FORMAT ? PERSONAL_REFERENCE_ARCHIVE_FORMAT : raw.format===EXERCISE_WAYPOINT_ARCHIVE_FORMAT ? PERSONAL_WAYPOINT_ARCHIVE_FORMAT : PERSONAL_PLAN_ARCHIVE_FORMAT }));
  if(snapshot.workspaceName!==undefined)throw Error("Exercise archive cannot contain a personal workspace name");
  exact(raw, { ...snapshot, format: raw.format });
  return snapshot;
}
export async function exportExerciseArchive(db: GreenCoreDB): Promise<string> {
  if (!isExerciseDatabase(db.name)) throw new Error("Exercise database required");
  const snapshot=await snapshotLocal(db);
  const text = JSON.stringify({ ...snapshot, format: snapshot.format===PERSONAL_ORDER_ARCHIVE_FORMAT ? EXERCISE_ORDER_ARCHIVE_FORMAT : snapshot.format===PERSONAL_REFERENCE_ARCHIVE_FORMAT ? EXERCISE_REFERENCE_ARCHIVE_FORMAT : snapshot.format===PERSONAL_WAYPOINT_ARCHIVE_FORMAT ? EXERCISE_WAYPOINT_ARCHIVE_FORMAT : EXERCISE_ARCHIVE_FORMAT });
  parseExerciseArchive(text);
  return text;
}
export async function restoreExerciseArchive(db: GreenCoreDB, text: string, storage: Parameters<typeof scopedDraftKeys>[0]): Promise<void> {
  if (!isExerciseDatabase(db.name)) throw new Error("Exercise database required");
  if (scopedDraftKeys(storage, journalNamespace("exercise", PERSONAL_WORKSPACE_ID)).length)
    throw new Error("Exercise drafts must be resolved before restore");
  if (await db.drafts.count()) throw new Error("Exercise drafts must be resolved before restore");
  return restoreLocal(db, parseExerciseArchive(text));
}
