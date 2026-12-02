import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, patchItem, deleteItem, restoreDeletedItem } from "../apps/web/src/repo.ts";

it.each([PERSONAL_WORKSPACE_ID, "shared-fixture"])("late editor write cannot mutate a tombstone or its queue (%s)", async workspaceId => {
  const db = new GreenCoreDB("late-draft-" + crypto.randomUUID());
  try {
    const item = await createItem(db, workspaceId, "local-user", "point", {type:"Point",coordinates:[11,60]});
    await patchItem(db,item.id,"local-user",{note:"committed"});
    await deleteItem(db,item.id,"local-user");
    const tombstone=await db.items.get(item.id), outbox=await db.outbox.toArray();
    // A late timer/unmount or another stale tab may still flush the note.
    await expect(patchItem(db,item.id,"local-user",{note:"late draft"})).rejects.toThrow("Restore the deleted item");
    expect(await db.items.get(item.id)).toEqual(tombstone);
    expect(await db.outbox.toArray()).toEqual(outbox);
    expect(await patchItem(db,item.id,"local-user",{})).toEqual(tombstone);
    const restored=await restoreDeletedItem(db,item.id);
    expect(restored).toMatchObject({id:item.id,deleted:false,note:"committed"});
    await patchItem(db,item.id,"local-user",{note:"late draft"});
    expect(await db.items.get(item.id)).toMatchObject({deleted:false,note:"late draft"});
    expect((await db.outbox.toArray()).some(o=>o.op.type==="delete")).toBe(false);
  } finally { await db.delete(); }
});
