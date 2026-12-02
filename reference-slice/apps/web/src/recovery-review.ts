import { ItemFields, PERSONAL_WORKSPACE_ID } from "@gc/domain";
import type { GreenCoreDB, SyncRecoveryEntry } from "./local-db.ts";
import { recoveryChoiceKey, parseSavedRecoveryChoice, type SavedRecoveryChoice } from "./recovery-choice.ts";

export type RecoveryReview = {
  entry: SyncRecoveryEntry;
  // Last materialised server row, never a claim of live server freshness.
  lastPulled: { version: number; deleted: boolean; fields: ItemFields } | null;
  pendingChanges: boolean;
  choice?: SavedRecoveryChoice;
  choiceUnavailable?: boolean;
};

/** Read-only input for a later shared conflict review. No network, replay or deletion. */
export async function readRecoveryReview(db: GreenCoreDB, workspaceId: string): Promise<RecoveryReview[]> {
  if (workspaceId === PERSONAL_WORKSPACE_ID) return [];
  return db.transaction("r", db.recovery, db.items, db.outbox, db.meta, async () => {
    const entries = await db.recovery.where("workspaceId").equals(workspaceId).toArray();
    const pending = new Set((await db.outbox.where("workspaceId").equals(workspaceId).toArray()).map(row => row.op.itemId));
    const reviews: RecoveryReview[] = [];
    for (const entry of entries) {
      const item = await db.items.get(entry.op.itemId);
      const pendingChanges = pending.has(entry.op.itemId);
      const minimumVersion = entry.result.status === "conflict" ? entry.result.serverVersion : 1;
      const valid = item && item.workspaceId === workspaceId && !pendingChanges && item.syncState !== "pending" &&
        item.recoveryNeedsPull === false && item.observedVersion === item.version && item.version >= minimumVersion;
      const marker = await db.meta.get(recoveryChoiceKey(workspaceId, entry.opId));
      const choice = parseSavedRecoveryChoice(marker?.value);
      reviews.push({ entry, pendingChanges, ...(choice ? { choice } : marker ? { choiceUnavailable:true } : {}), lastPulled: valid ?
        { version: item.version, deleted: item.deleted, fields: ItemFields.parse(item) } : null });
    }
    return reviews.sort((a,b) => b.entry.recordedAt.localeCompare(a.entry.recordedAt) || a.entry.opId.localeCompare(b.entry.opId));
  });
}
