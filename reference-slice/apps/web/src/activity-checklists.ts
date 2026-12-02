import { PERSONAL_WORKSPACE_ID, type Style } from "@gc/domain";
import type { GreenCoreDB, LocalItem } from "./local-db.ts";
import { createItem, patchItem } from "./repo.ts";
import { t } from "./i18n.ts";

export type TemplateId = keyof typeof t.activityTemplates;
export const templateIds = ["cleanup", "search", "event", "shelter", "household"] as const;
const normalize = (s: string) => s.trim().normalize("NFC").toLocaleLowerCase("nb-NO");
export type ChecklistResult = { created: number; skipped: number; present: LocalItem[] };

// This intentionally uses the existing private tasks, not a second checklist
// store. Serialize discovery and all item/outbox writes in one transaction.
export async function applyPersonalTemplate(db: GreenCoreDB, actor: string, id: TemplateId, style?: Style): Promise<ChecklistResult> {
  if (!templateIds.includes(id)) throw new Error("Unknown template");
  const titles = t.activityTemplates[id].titles;
  return db.transaction("rw", db.items, db.outbox, db.meta, async () => {
    const live = (await db.items.where("workspaceId").equals(PERSONAL_WORKSPACE_ID).toArray()).filter(i => !i.deleted && i.kind === "task");
    const present: LocalItem[] = [];
    let created = 0, skipped = 0;
    for (const title of titles) {
      const match = live.find(i => normalize(i.title) === normalize(title));
      if (match) { present.push(match); skipped++; continue; }
      const row = await createItem(db, PERSONAL_WORKSPACE_ID, actor, "task", null, style);
      const saved = await patchItem(db, row.id, actor, { title });
      live.push(saved); present.push(saved); created++;
    }
    return { created, skipped, present };
  });
}
