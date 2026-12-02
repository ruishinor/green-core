import { PERSONAL_WORKSPACE_ID } from "@gc/domain";
import type { GreenCoreDB } from "./local-db.ts";
import { clearScopedDrafts } from "./draft-journal.ts";
import { isExerciseDatabase, journalNamespace } from "./workspace-mode.ts";

// The caller must hold the exercise session lease. Recheck exact database and
// record scope before any mutation. localStorage and IDB cannot commit atomically.
export async function eraseExerciseData(db: GreenCoreDB, storage: Parameters<typeof clearScopedDrafts>[0]): Promise<void> {
  if (!isExerciseDatabase(db.name)) throw new Error("Exercise database required");
  await db.transaction("rw", db.items, db.outbox, db.meta, db.recovery, async () => {
    if ((await db.items.toArray()).some(row => row.workspaceId !== PERSONAL_WORKSPACE_ID || row.version !== 0 ||
          row.createdBy !== "local-user" || row.updatedBy !== "local-user") ||
        (await db.outbox.toArray()).some(row => row.workspaceId !== PERSONAL_WORKSPACE_ID || row.attempts !== 0) ||
        (await db.meta.toArray()).some(row => row.key !== "lastStyle") || await db.recovery.count())
      throw new Error("Unexpected exercise data scope");
    // If draft removal fails, the committed rows remain untouched. A subsequent
    // DB failure may leave drafts removed; the UI never claims complete success.
    clearScopedDrafts(storage, journalNamespace("exercise", PERSONAL_WORKSPACE_ID));
    await db.items.clear(); await db.outbox.clear(); await db.meta.clear(); await db.recovery.clear();
    if (await db.items.count() || await db.outbox.count() || await db.meta.count() || await db.recovery.count())
      throw new Error("Exercise data remains");
  });
}
