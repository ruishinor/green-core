// Personal templates (handbook Part 5, WP-C4, owner decision O-4).
// A template is user content in GreenCoreDB. Preparedness places and contacts can be
// referenced only through device-only links in PreparednessDB.templateLinks, and only
// when the person switched them on in Resources (templateEligible). Names, addresses,
// coordinates and contact methods are never copied into a template, an item, the
// personal archive or a template file.
import { z } from "zod";
import { Geometry, Style, PERSONAL_WORKSPACE_ID } from "@gc/domain";
import type { GreenCoreDB, LocalItem, PersonalTemplate, TemplateEntry } from "./local-db.ts";
import { PreparednessDB, readPreparedness, type PreparednessRecord, type TemplateLink } from "./preparedness.ts";
import { createItem, patchItem } from "./repo.ts";
import { keysAfter } from "./sort-key.ts";
import { sortItems } from "./ordering.ts";
import { isExerciseDatabase } from "./workspace-mode.ts";

export type { PersonalTemplate, TemplateEntry };
export const MAX_TEMPLATES = 100, MAX_TEMPLATE_ENTRIES = 100, MAX_TEMPLATE_CONTACTS = 20;
export const TEMPLATE_FILE_FORMAT = "green-core/template@1";
export const TEMPLATE_MEDIA_TYPE = "application/vnd.green-core.template+json";
const ACTOR = "local-user";

const name = z.string().trim().min(1).max(80).refine(s => !/[\u0000-\u001f\u007f]/u.test(s));
const Entry = z.object({
  entryId: z.uuid(),
  kind: z.enum(["task", "note", "point", "line", "area"]),
  title: z.string().max(200), note: z.string().max(20_000),
  geometry: Geometry.nullable().optional(),
  style: Style.optional(),
  privateRef: z.uuid().optional(),
  contactRefs: z.array(z.uuid()).max(MAX_TEMPLATE_CONTACTS).optional(),
}).strict().superRefine((entry, ctx) => {
  const g = entry.geometry;
  const fits = !g || (entry.kind === "point" ? g.type === "Point" : entry.kind === "line" ? g.type === "LineString"
    : entry.kind === "area" ? g.type === "Polygon" || g.type === "MultiPolygon" : true);
  if (!fits) ctx.addIssue({ code: "custom", message: "geometry does not fit kind" });
  if ((entry.kind === "point" || entry.kind === "line" || entry.kind === "area") && !g) ctx.addIssue({ code: "custom", message: "map entry needs geometry" });
  if (entry.privateRef && entry.kind !== "task") ctx.addIssue({ code: "custom", message: "private place only on tasks" });
  if (entry.contactRefs && entry.kind !== "task") ctx.addIssue({ code: "custom", message: "contacts only on tasks" });
});
export const PersonalTemplateSchema = z.object({
  id: z.uuid(), name, version: z.number().int().min(1),
  entries: z.array(Entry).min(1).max(MAX_TEMPLATE_ENTRIES),
  createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
  origin: z.enum(["user", "imported"]),
}).strict().refine(t => new Set(t.entries.map(e => e.entryId)).size === t.entries.length, "duplicate entry");

/** What the editor hands over: private choices are record ids, resolved to links on save. */
export type DraftEntry = Omit<TemplateEntry, "privateRef" | "contactRefs"> & { placeId?: string; contactIds?: string[] };
export type TemplateDraft = { id?: string; name: string; entries: DraftEntry[] };

export const normalizeTitle = (s: string) => s.trim().normalize("NFC").toLocaleLowerCase("nb-NO");
const now = () => new Date().toISOString();

/** Template entries from existing items. Status, references, times, verification, links and history are never copied. */
export function entriesFromItems(items: readonly LocalItem[], withLocation: ReadonlySet<string>): DraftEntry[] {
  return items.filter(i => i.kind !== "resource").map(i => {
    const kind = i.kind as TemplateEntry["kind"], map = kind === "point" || kind === "line" || kind === "area";
    const keep = map || withLocation.has(i.id);
    return { entryId: crypto.randomUUID(), kind, title: i.title, note: i.note,
      ...(keep && i.geometry ? { geometry: i.geometry, style: i.style } : {}) };
  });
}

export async function listTemplates(db: GreenCoreDB): Promise<PersonalTemplate[]> {
  return (await db.templates.toArray()).map(t => PersonalTemplateSchema.parse(t)).sort((a, b) => a.name.localeCompare(b.name, "nb"));
}

async function eligible(prep: PreparednessDB): Promise<Map<string, PreparednessRecord>> {
  return new Map((await readPreparedness(prep)).filter(r => r.templateEligible).map(r => [r.id, r]));
}

/** Create or edit a template. Editing increments `version`; tasks made earlier never change. */
export async function saveTemplate(db: GreenCoreDB, prep: PreparednessDB, draft: TemplateDraft): Promise<PersonalTemplate> {
  if (isExercise(db)) throw Error("Personal templates are personal only");
  const allowed = await eligible(prep);
  const prior = draft.id ? await db.templates.get(draft.id) : undefined;
  if (draft.id && !prior) throw Error("Template changed");
  const id = prior?.id ?? crypto.randomUUID();
  const links: TemplateLink[] = [];
  const priorLinks = prior ? await prep.templateLinks.where("templateId").equals(id).toArray() : [];
  const link = (recordType: TemplateLink["recordType"], recordId: string) => {
    const record = allowed.get(recordId);
    // A record kept from before may have been switched off since; keep its link so the entry says "No longer available".
    const kept = priorLinks.find(l => l.recordType === recordType && l.recordId === recordId);
    if (!kept && (!record || record.kind !== recordType)) throw Error("Not available for templates");
    const row = { id: kept?.id ?? crypto.randomUUID(), templateId: id, recordType, recordId };
    links.push(row); return row.id;
  };
  const entries: TemplateEntry[] = draft.entries.map(({ placeId, contactIds, ...entry }) => ({
    ...entry,
    ...(placeId ? { privateRef: link("place", placeId) } : {}),
    ...(contactIds?.length ? { contactRefs: [...new Set(contactIds)].map(c => link("contact", c)) } : {}),
  }));
  const at = now();
  const template = PersonalTemplateSchema.parse({ id, name: draft.name, version: (prior?.version ?? 0) + 1, entries,
    createdAt: prior?.createdAt ?? at, updatedAt: at, origin: prior?.origin ?? "user" });
  // Two databases cannot commit together: write the device-only links first, then the template.
  // If the template write fails, the new links are removed again.
  await prep.transaction("rw", prep.templateLinks, async () => {
    await prep.templateLinks.where("templateId").equals(id).delete();
    await prep.templateLinks.bulkAdd(links);
  });
  try {
    await db.transaction("rw", db.templates, async () => {
      const current = await db.templates.get(id);
      if (prior ? current?.version !== prior.version : current) throw Error("Template changed");
      if (!prior && await db.templates.count() >= MAX_TEMPLATES) throw Error("Template limit");
      await db.templates.put(template);
    });
  } catch (error) {
    await prep.transaction("rw", prep.templateLinks, async () => {
      await prep.templateLinks.where("templateId").equals(id).delete();
      await prep.templateLinks.bulkAdd(priorLinks);
    });
    throw error;
  }
  return template;
}

export async function deleteTemplate(db: GreenCoreDB, prep: PreparednessDB, id: string): Promise<void> {
  await db.templates.delete(id);
  await prep.templateLinks.where("templateId").equals(id).delete();
}

export type PrivateRef = { recordId: string; label: string; method?: string; available: boolean };
export type PreviewRow = { entry: TemplateEntry; duplicate: boolean; place?: PrivateRef; contacts: PrivateRef[] };

/** The editor's view of a stored template: link ids resolved back to record ids. */
export async function templateDraft(prep: PreparednessDB, template: PersonalTemplate): Promise<TemplateDraft> {
  const links = new Map((await prep.templateLinks.where("templateId").equals(template.id).toArray()).map(l => [l.id, l]));
  return { id: template.id, name: template.name, entries: template.entries.map(({ privateRef, contactRefs, ...entry }) => ({
    ...entry,
    ...(privateRef && links.get(privateRef) ? { placeId: links.get(privateRef)!.recordId } : {}),
    ...(contactRefs ? { contactIds: contactRefs.flatMap(r => links.get(r) ? [links.get(r)!.recordId] : []) } : {}),
  })) };
}

/** Apply preview: duplicates are not-done tasks with the same normalised title (D-14 skip rule). */
export async function previewTemplate(db: GreenCoreDB, prep: PreparednessDB, template: PersonalTemplate): Promise<PreviewRow[]> {
  const open = new Set((await db.items.where("workspaceId").equals(PERSONAL_WORKSPACE_ID).toArray())
    .filter(i => !i.deleted && i.kind === "task" && i.workStatus !== "done" && i.workStatus !== "cancelled").map(i => normalizeTitle(i.title)));
  const links = new Map((await prep.templateLinks.where("templateId").equals(template.id).toArray()).map(l => [l.id, l]));
  const allowed = await eligible(prep);
  const resolve = (ref: string, type: TemplateLink["recordType"]): PrivateRef => {
    const link = links.get(ref), record = link && link.recordType === type ? allowed.get(link.recordId) : undefined;
    return record ? { recordId: record.id, label: record.label, ...(record.kind === "contact" ? { method: record.method } : {}), available: true }
      : { recordId: link?.recordId ?? "", label: "", available: false };
  };
  return template.entries.map(entry => ({
    entry,
    duplicate: entry.kind === "task" && open.has(normalizeTitle(entry.title)),
    ...(entry.privateRef ? { place: resolve(entry.privateRef, "place") } : {}),
    contacts: (entry.contactRefs ?? []).map(r => resolve(r, "contact")),
  }));
}

/**
 * Apply the ticked entries in template order, in one transaction. Tasks get sort keys after the
 * last task, so the person's manual order is kept. Private place and contact links are written
 * to the device-only store afterwards; a place or contact that is no longer available is skipped.
 */
export async function applyTemplate(db: GreenCoreDB, prep: PreparednessDB, template: PersonalTemplate, entryIds: readonly string[]):
  Promise<{ added: LocalItem[]; unavailable: number }> {
  if (isExercise(db)) throw Error("Personal templates are personal only");
  const chosen = template.entries.filter(e => entryIds.includes(e.entryId));
  if (!chosen.length || chosen.length !== new Set(entryIds).size) throw Error("Invalid selection");
  const rows = await previewTemplate(db, prep, template);
  const added = await db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    const tasks = sortItems((await db.items.where("workspaceId").equals(PERSONAL_WORKSPACE_ID).toArray()).filter(i => !i.deleted && i.kind === "task"));
    const keys = tasks.map(t => t.sortKey ?? null);
    const ordered = keys.every((k, i) => k !== null && (i === 0 || keys[i - 1]! < k));
    let after = ordered ? keys[keys.length - 1] ?? null : null;
    // When some tasks have no key yet, give every existing task a key first (in its current order), so new ones land last.
    if (!ordered) {
      const fresh = keysAfter(null, tasks.length);
      for (const [i, task] of tasks.entries()) await patchItem(db, task.id, ACTOR, { sortKey: fresh[i]! });
      after = fresh[fresh.length - 1]!;
    }
    const newKeys = keysAfter(after, chosen.filter(e => e.kind === "task").length);
    const created: LocalItem[] = [];
    for (const entry of chosen) {
      const item = await createItem(db, PERSONAL_WORKSPACE_ID, ACTOR, entry.kind, entry.geometry ?? null, entry.style);
      created.push(await patchItem(db, item.id, ACTOR, { title: entry.title, note: entry.note,
        ...(entry.kind === "task" ? { sortKey: newKeys.shift()! } : {}) }));
    }
    return created;
  });
  let unavailable = 0;
  await prep.transaction("rw", prep.taskLinks, async () => {
    for (const [i, entry] of chosen.entries()) {
      const row = rows.find(r => r.entry.entryId === entry.entryId)!;
      const place = row.place?.available ? row.place.recordId : undefined;
      const contacts = row.contacts.filter(c => c.available).map(c => c.recordId);
      unavailable += (row.place && !row.place.available ? 1 : 0) + row.contacts.filter(c => !c.available).length;
      if (place || contacts.length) await prep.taskLinks.put({ taskId: added[i]!.id, ...(place ? { placeId: place } : {}), contactIds: contacts });
    }
  });
  return { added, unavailable };
}

/** Template file for sharing. Private entries are left out, and the count says how many. */
export function exportTemplateFile(template: PersonalTemplate): { text: string; omitted: number } {
  let omitted = 0;
  const entries = template.entries.flatMap(({ privateRef, contactRefs, ...entry }) => {
    omitted += (contactRefs?.length ?? 0) + (privateRef ? 1 : 0);
    return [entry];
  });
  const text = JSON.stringify({ format: TEMPLATE_FILE_FORMAT, template: { ...template, entries } }, null, 2);
  return { text, omitted };
}

/** Read a template file. Never overwrites: an existing id gets a new id and "(imported)" in its name. */
export async function importTemplateFile(db: GreenCoreDB, text: string, importedLabel: string): Promise<PersonalTemplate> {
  if (isExercise(db)) throw Error("Personal templates are personal only");
  if (text.length > 2 * 1024 * 1024) throw Error("Template file too large");
  const raw: unknown = JSON.parse(text);
  if (typeof raw !== "object" || raw === null || (raw as { format?: unknown }).format !== TEMPLATE_FILE_FORMAT) throw Error("Not a template file");
  const parsed = PersonalTemplateSchema.parse((raw as { template: unknown }).template);
  if (parsed.entries.some(e => e.privateRef || e.contactRefs)) throw Error("Template files cannot contain private entries");
  return db.transaction("rw", db.templates, async () => {
    const taken = !!(await db.templates.get(parsed.id));
    if (await db.templates.count() >= MAX_TEMPLATES) throw Error("Template limit");
    const at = now();
    const row = PersonalTemplateSchema.parse({ ...parsed, id: taken ? crypto.randomUUID() : parsed.id,
      name: taken ? `${parsed.name.slice(0, 80 - importedLabel.length - 1)} ${importedLabel}` : parsed.name,
      version: 1, createdAt: at, updatedAt: at, origin: "imported" });
    await db.templates.add(row);
    return row;
  });
}

/** Task view: device-only place and "Who to contact" for a task made from a template. */
export async function taskPrivateLinks(prep: PreparednessDB, taskId: string): Promise<{ place?: PrivateRef; contacts: PrivateRef[] } | null> {
  const row = await prep.taskLinks.get(taskId);
  if (!row) return null;
  const records = new Map((await readPreparedness(prep)).map(r => [r.id, r]));
  const ref = (id: string): PrivateRef => {
    const r = records.get(id);
    return r ? { recordId: id, label: r.label, ...(r.kind === "contact" ? { method: r.method } : {}), available: true } : { recordId: id, label: "", available: false };
  };
  return { ...(row.placeId ? { place: ref(row.placeId) } : {}), contacts: row.contactIds.map(ref) };
}

function isExercise(db: GreenCoreDB) { return isExerciseDatabase(db.name); }
