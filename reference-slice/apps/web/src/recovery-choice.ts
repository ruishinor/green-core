import { ItemFields, PERSONAL_PLANNING_FIELDS, PERSONAL_WORKSPACE_ID, type ItemFields as Fields } from "@gc/domain";
import { AccountGreenCoreDB } from "./account-db.ts";
import { patchItem } from "./repo.ts";

export type RecoveryChoice = { kind: "keep"; version: number } |
  { kind: "propose"; version: number; fields: string[] };
export type SavedRecoveryChoice = { kind: "kept-local" | "queued" | "dismissed"; version: number; operationId?: string };
export function parseSavedRecoveryChoice(value: unknown): SavedRecoveryChoice | undefined {
  if (!value || typeof value !== "object") return undefined;
  const row = value as Record<string, unknown>;
  if (row.kind === "dismissed" && typeof row.version === "number" && Number.isSafeInteger(row.version) && row.version >= 0)
    return {kind:"dismissed",version:row.version};
  if (typeof row.version !== "number" || !Number.isSafeInteger(row.version) || row.version <= 0) return undefined;
  if (row.kind === "kept-local") return {kind:"kept-local",version:row.version};
  if (row.kind === "queued" && typeof row.operationId === "string" && /^[0-9a-f-]{36}$/i.test(row.operationId))
    return {kind:"queued",version:row.version,operationId:row.operationId};
  return undefined;
}
export const recoveryChoiceKey = (workspaceId: string, opId: string) => "recovery-choice:" + workspaceId + ":" + opId;

/** The caller must have obtained the current account ID and write permission
 * from an authenticated controller. This only queues a NEW local patch; the
 * server remains authoritative. Never use it to replay the original operation. */
export async function saveRecoveryChoice(db: AccountGreenCoreDB, accountId: string, workspaceId: string,
  opId: string, choice: RecoveryChoice): Promise<SavedRecoveryChoice> {
  if (!(db instanceof AccountGreenCoreDB) || db.accountId !== accountId || workspaceId === PERSONAL_WORKSPACE_ID)
    throw new Error("Wrong account or workspace");
  if (!Number.isSafeInteger(choice.version) || choice.version <= 0) throw new Error("Invalid reviewed version");
  return db.transaction("rw", db.recovery, db.items, db.outbox, db.meta, async () => {
    const key = recoveryChoiceKey(workspaceId, opId);
    if (await db.meta.get(key)) throw new Error("This attempt has already been reviewed");
    const entry = await db.recovery.get(opId);
    if (!entry || entry.workspaceId !== workspaceId || entry.op.opId !== opId ||
        entry.result.status !== "conflict" || entry.op.type !== "patch")
      throw new Error("Only a disputed patch can be reviewed here");
    const item = await db.items.get(entry.op.itemId);
    const pending = await db.outbox.where("workspaceId").equals(workspaceId).toArray();
    if (!item || item.workspaceId !== workspaceId || item.deleted || item.syncState === "pending" ||
        item.recoveryNeedsPull !== false || item.version !== choice.version || item.observedVersion !== item.version ||
        item.version < entry.result.serverVersion || pending.some(row => row.op.itemId === item.id))
      throw new Error("Get the latest version before reviewing this change");
    const result = entry.result, attempted = entry.op;
    let saved: SavedRecoveryChoice = { kind:"kept-local", version:item.version };
    if (choice.kind === "propose") {
      const keys = choice.fields;
      if (!keys.length || new Set(keys).size !== keys.length ||
          keys.some(k => !result.conflictingFields.includes(k) || !Object.hasOwn(attempted.fields,k) ||
            !Object.hasOwn(ItemFields.shape,k) || (PERSONAL_PLANNING_FIELDS as readonly string[]).includes(k)))
        throw new Error("Choose only disputed shared fields");
      const fields = ItemFields.partial().strict().parse(Object.fromEntries(keys.map(k => [k, attempted.fields[k as keyof Fields]])));
      await patchItem(db,item.id,accountId,fields);
      const queued = (await db.outbox.where("workspaceId").equals(workspaceId).toArray()).filter(row => row.op.itemId === item.id);
      if (queued.length !== 1 || queued[0].op.type !== "patch" || queued[0].op.opId === opId ||
          queued[0].op.baseVersion !== choice.version) throw new Error("Could not confirm the new patch");
      saved = {kind:"queued", version:item.version, operationId:queued[0].opId};
    }
    // Retain the terminal operation and server outcome. A local choice is not
    // a server acknowledgement or removal of a conflict or history record.
    await db.meta.add({ key, value:saved });
    return saved;
  });
}

/** Close a change the group's map did not take (for example after a role change, or a delete of
 * something another member already changed). The entry itself is kept; only the choice is stored.
 * A refused new item was never on the group's map, so its local copy is removed: nothing else
 * would ever replace it, and leaving it would show it as if it were shared. */
export async function dismissRecovery(db: AccountGreenCoreDB, accountId: string, workspaceId: string, opId: string): Promise<SavedRecoveryChoice> {
  if (!(db instanceof AccountGreenCoreDB) || db.accountId !== accountId || workspaceId === PERSONAL_WORKSPACE_ID)
    throw new Error("Wrong account or workspace");
  return db.transaction("rw", db.recovery, db.items, db.outbox, db.meta, async () => {
    const key = recoveryChoiceKey(workspaceId, opId);
    if (await db.meta.get(key)) throw new Error("This attempt has already been reviewed");
    const entry = await db.recovery.get(opId);
    if (!entry || entry.workspaceId !== workspaceId || entry.op.opId !== opId) throw new Error("Unknown attempt");
    const item = await db.items.get(entry.op.itemId);
    const pending = (await db.outbox.where("workspaceId").equals(workspaceId).toArray()).some(row => row.op.itemId === entry.op.itemId);
    if (entry.op.type === "create" && entry.result.status === "rejected" && item && item.workspaceId === workspaceId && item.version === 0 && !pending)
      await db.items.delete(item.id);
    const saved: SavedRecoveryChoice = { kind: "dismissed", version: item?.version ?? 0 };
    await db.meta.add({ key, value: saved });
    return saved;
  });
}
