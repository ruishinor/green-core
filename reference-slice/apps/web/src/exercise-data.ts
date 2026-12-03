import { PreparednessDB } from "./preparedness.ts";
import { PERSONAL_WORKSPACE_ID } from "@gc/domain";
import type { GreenCoreDB } from "./local-db.ts";
import { clearScopedDrafts } from "./draft-journal.ts";
import { isExerciseDatabase, journalNamespace } from "./workspace-mode.ts";

// The caller must hold the exercise session lease. Recheck exact database and
// record scope before any mutation. localStorage and IDB cannot commit atomically.
export async function eraseExerciseData(db: GreenCoreDB, storage: Parameters<typeof clearScopedDrafts>[0]): Promise<void> {
  if (!isExerciseDatabase(db.name)) throw new Error("Exercise database required");
  await db.transaction("rw", [db.items, db.outbox, db.meta, db.recovery, db.drafts, db.templates], async () => {
    if ((await db.items.toArray()).some(row => row.workspaceId !== PERSONAL_WORKSPACE_ID || row.version !== 0 ||
          row.createdBy !== "local-user" || row.updatedBy !== "local-user") ||
        (await db.outbox.toArray()).some(row => row.workspaceId !== PERSONAL_WORKSPACE_ID || row.attempts !== 0) ||
        (await db.meta.toArray()).some(row => row.key !== "lastStyle") || await db.recovery.count())
      throw new Error("Unexpected exercise data scope");
    // If draft removal fails, the committed rows remain untouched. A subsequent
    // DB failure may leave drafts removed; the UI never claims complete success.
    clearScopedDrafts(storage, journalNamespace("exercise", PERSONAL_WORKSPACE_ID));
    await db.items.clear(); await db.outbox.clear(); await db.meta.clear(); await db.recovery.clear(); await db.drafts.clear(); await db.templates.clear();
    if (await db.items.count() || await db.outbox.count() || await db.meta.count() || await db.recovery.count() || await db.drafts.count() || await db.templates.count())
      throw new Error("Exercise data remains");
  });
  // The dedicated preparedness store is not part of the ordinary exercise archive.
  // If its clearing fails, the caller reports incomplete erasure, never success.
  const prep=new PreparednessDB("exercise");
  try {await prep.transaction("rw",[prep.records,prep.preferences,prep.templates,prep.assignments,prep.templateLinks,prep.taskLinks],async()=>{await prep.records.clear();await prep.preferences.clear();await prep.templates.clear();await prep.assignments.clear();await prep.templateLinks.clear();await prep.taskLinks.clear();if(await prep.records.count()||await prep.preferences.count()||await prep.templates.count()||await prep.assignments.count()||await prep.templateLinks.count()||await prep.taskLinks.count())throw Error("Exercise preparedness data remains");});}
  finally{prep.close();}
}
