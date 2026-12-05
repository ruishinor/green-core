import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { newItemFields, PERSONAL_WORKSPACE_ID } from "@gc/domain";
import { createAccountDatabase } from "../apps/web/src/account-db.ts";
import { saveRecoveryChoice } from "../apps/web/src/recovery-choice.ts";
import { readRecoveryReview } from "../apps/web/src/recovery-review.ts";

describe("explicit local conflict choice",()=>{
  it("queues a fresh patch only for selected disputed fields and retains the previous attempt",async()=>{
    const account="fixture-"+crypto.randomUUID(), db=createAccountDatabase(account);
    const ws=crypto.randomUUID(), id=crypto.randomUUID(), opId=crypto.randomUUID(), time="2026-12-02T00:00:00Z";
    try {
      await db.items.add({...newItemFields("note",null),id,workspaceId:ws,version:2,observedVersion:2,recoveryNeedsPull:false,
        deleted:false,createdBy:account,updatedBy:account,createdAt:time,updatedAt:time,syncState:"conflict",note:"server note",title:"already applied"});
      await db.recovery.add({opId,workspaceId:ws,recordedAt:time,
        op:{type:"patch",opId,itemId:id,baseVersion:1,clientTime:time,fields:{note:"my proposal",title:"already applied",referenceName:"Private fixture"}},
        result:{opId,status:"conflict",conflictId:crypto.randomUUID(),conflictingFields:["note","referenceName"],serverVersion:2}});
      const proposal={kind:"propose" as const,version:2,fields:["note"]};
      await expect(saveRecoveryChoice(db,"other-account",ws,opId,proposal)).rejects.toThrow(/Wrong account/);
      await expect(saveRecoveryChoice(db,account,PERSONAL_WORKSPACE_ID,opId,proposal)).rejects.toThrow(/Wrong account/);
      await expect(saveRecoveryChoice(db,account,ws,opId,{...proposal,version:1})).rejects.toThrow(/latest version/);
      await expect(saveRecoveryChoice(db,account,ws,opId,{...proposal,fields:["title"]})).rejects.toThrow(/disputed/);
      await expect(saveRecoveryChoice(db,account,ws,opId,{...proposal,fields:["referenceName"]})).rejects.toThrow(/disputed shared fields/);
      expect(await db.outbox.count()).toBe(0);
      const saved=await saveRecoveryChoice(db,account,ws,opId,proposal);
      expect(saved.kind).toBe("queued");expect(saved.operationId).not.toBe(opId);
      expect(await db.outbox.toArray()).toEqual([expect.objectContaining({opId:saved.operationId,op:expect.objectContaining({type:"patch",baseVersion:2,fields:{note:"my proposal"}})})]);
      expect(await db.recovery.count()).toBe(1);
      expect(await readRecoveryReview(db,ws)).toEqual([expect.objectContaining({choice:saved,pendingChanges:true})]);
      await expect(saveRecoveryChoice(db,account,ws,opId,proposal)).rejects.toThrow(/already been reviewed/);
      expect(await db.outbox.count()).toBe(1);
    }finally{await db.delete();}
  });
  it("sends my version again for a disputed planning field on a group's task (GC-ADR-005 A20)",async()=>{
    const account="fixture-"+crypto.randomUUID(),db=createAccountDatabase(account),ws=crypto.randomUUID(),id=crypto.randomUUID(),opId=crypto.randomUUID(),time="2026-12-02T00:00:00Z";
    try{
      await db.items.add({...newItemFields("task",null),id,workspaceId:ws,version:2,observedVersion:2,recoveryNeedsPull:false,
        deleted:false,createdBy:account,updatedBy:account,createdAt:time,updatedAt:time,syncState:"conflict",title:"Ta med kart",priority:"low",dueAt:"2027-01-10T08:00:00.000Z"});
      await db.recovery.add({opId,workspaceId:ws,recordedAt:time,
        op:{type:"patch",opId,itemId:id,baseVersion:1,clientTime:time,fields:{priority:"high",dueAt:"2027-01-11T08:00:00.000Z"}},
        result:{opId,status:"conflict",conflictId:crypto.randomUUID(),conflictingFields:["priority","dueAt"],serverVersion:2}});
      const saved=await saveRecoveryChoice(db,account,ws,opId,{kind:"propose",version:2,fields:["priority","dueAt"]});
      expect(saved.kind).toBe("queued");
      expect(await db.outbox.toArray()).toEqual([expect.objectContaining({opId:saved.operationId,
        op:expect.objectContaining({type:"patch",baseVersion:2,fields:{priority:"high",dueAt:"2027-01-11T08:00:00.000Z"}})})]);
    }finally{await db.delete();}
  });
  it("keeps the last pulled value without queuing, replaying, or erasing the history",async()=>{
    const account="fixture-"+crypto.randomUUID(),db=createAccountDatabase(account),ws=crypto.randomUUID(),id=crypto.randomUUID(),opId=crypto.randomUUID(),time="2026-12-02T00:00:00Z";
    try{
      await db.items.add({...newItemFields("note",null),id,workspaceId:ws,version:2,observedVersion:2,recoveryNeedsPull:false,
        deleted:false,createdBy:account,updatedBy:account,createdAt:time,updatedAt:time,syncState:"conflict",note:"server"});
      await db.recovery.add({opId,workspaceId:ws,recordedAt:time,op:{type:"patch",opId,itemId:id,baseVersion:1,clientTime:time,fields:{note:"proposal"}},
        result:{opId,status:"conflict",conflictId:crypto.randomUUID(),conflictingFields:["note"],serverVersion:2}});
      const before=await db.items.get(id);
      expect(await saveRecoveryChoice(db,account,ws,opId,{kind:"keep",version:2})).toEqual({kind:"kept-local",version:2});
      expect(await db.items.get(id)).toEqual(before);
      expect(await db.outbox.count()).toBe(0);expect(await db.recovery.count()).toBe(1);
    }finally{await db.delete();}
  });
});
