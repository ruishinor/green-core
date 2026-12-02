import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { PERSONAL_WORKSPACE_ID, PushRequest } from "@gc/domain";
import { GreenCoreDB } from "../apps/web/src/local-db.ts";
import { createItem, deleteItem, patchItem, personalDeletedItems, restoreDeletedItem } from "../apps/web/src/repo.ts";

it("personal recovery survives reopening, excludes shared rows and refuses attempted deletes", async () => {
  const name = "deleted-recovery-" + crypto.randomUUID();
  let db = new GreenCoreDB(name);
  try {
    const a = await createItem(db, PERSONAL_WORKSPACE_ID, "local-user", "point", {type:"Point",coordinates:[11,60]});
    const b = await createItem(db, PERSONAL_WORKSPACE_ID, "local-user", "point", {type:"Point",coordinates:[11.1,60]});
    const c = await createItem(db, crypto.randomUUID(), "member", "point", {type:"Point",coordinates:[11.2,60]});
    await patchItem(db, a.id, "local-user", {title:"Recover",note:"Original note"});
    await deleteItem(db,a.id,"local-user");
    await deleteItem(db,b.id,"local-user");
    await deleteItem(db,c.id,"member");
    const attempted = (await db.outbox.toArray()).find(o=>o.op.type==="delete" && o.op.itemId===b.id)!;
    await db.outbox.update(attempted.opId,{attempts:1});
    db.close(); db = new GreenCoreDB(name);
    const rows = await personalDeletedItems(db);
    expect(Object.fromEntries(rows.map(row=>[row.item.id,row.recoverable]))).toEqual({[a.id]:true,[b.id]:false});
    const restored = await restoreDeletedItem(db,a.id);
    expect(restored).toMatchObject({id:a.id,deleted:false,title:"Recover",note:"Original note",geometry:a.geometry});
    expect(await restoreDeletedItem(db,b.id)).toBeNull();
    expect(await restoreDeletedItem(db,a.id)).toBeNull();
    expect((await personalDeletedItems(db)).map(row=>row.item.id)).toEqual([b.id]);
    const ops = await db.outbox.where("workspaceId").equals(PERSONAL_WORKSPACE_ID).toArray();
    expect(ops.filter(o=>o.op.type==="delete").map(o=>o.op.itemId)).toEqual([b.id]);
    expect(PushRequest.safeParse({ops:ops.map(o=>o.op)}).success).toBe(true);
    expect((await db.items.get(c.id))?.deleted).toBe(true);
  } finally { await db.delete(); }
});
