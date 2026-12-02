import {test,expect} from "vitest";
import {coordinationCounts} from "../apps/web/src/coordination-projection.ts";
const ws="fixture";
const row=(id:string,workStatus:"open"|"in_progress"|"done"|"cancelled"|"none")=>({id,workspaceId:ws,kind:"task" as const,deleted:false,workStatus});
test("counts all explicit statuses once and ignores non-task records and tombstones",()=>{
 const rows=[row("a","open"),row("b","in_progress"),row("c","done"),row("d","cancelled"),row("e","none"),{...row("f","open"),deleted:true},{...row("g","none"),kind:"note" as const}];
 expect(coordinationCounts(ws,rows)).toEqual({open:1,in_progress:1,done:1,cancelled:1,none:1});
 expect(coordinationCounts(ws,[])).toEqual({open:0,in_progress:0,done:0,cancelled:0,none:0});
 expect(()=>coordinationCounts(ws,[...rows,rows[0]!])).toThrow();
 expect(()=>coordinationCounts(ws,[...rows,{...row("other","open"),workspaceId:"other"}])).toThrow();
});
