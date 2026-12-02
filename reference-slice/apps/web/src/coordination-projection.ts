import type { Item } from "@gc/domain";

type BoardRow = Pick<Item,"id"|"workspaceId"|"kind"|"deleted"|"workStatus">;
export type TaskCounts = {open:number;in_progress:number;done:number;cancelled:number;none:number};
// A read-only projection of one explicitly scoped snapshot. Do not infer
// attendance, availability, assignment, acceptance or synchronization.
export function coordinationCounts(workspaceId:string,rows:readonly BoardRow[]):TaskCounts{
 const counts:TaskCounts={open:0,in_progress:0,done:0,cancelled:0,none:0};
 const seen=new Set<string>();
 for(const row of rows){
   if(row.workspaceId!==workspaceId||seen.has(row.id))throw Error("Invalid coordination snapshot");
   seen.add(row.id);
   if(!row.deleted&&row.kind==="task"){
     if(!Object.hasOwn(counts,row.workStatus))throw Error("Invalid task status");
     counts[row.workStatus]++;
   }
 }
 return counts;
}
