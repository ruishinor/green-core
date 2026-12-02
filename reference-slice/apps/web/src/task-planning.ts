import type {Item} from "@gc/domain";
export const scheduleFields=["priority","dueAt","prerequisiteTaskIds"] as const;
export function hasSchedule(item:object){return scheduleFields.some(key=>Object.hasOwn(item,key));}
export function prerequisiteTarget(task:Item,id:string,items:Item[]){
  return items.find(i=>i.id===id&&i.workspaceId===task.workspaceId&&i.kind==="task"&&!i.deleted);
}
export function pendingPrerequisites(task:Item,items:Item[]){
  return (task.prerequisiteTaskIds??[]).filter(id=>prerequisiteTarget(task,id,items)?.workStatus!=="done");
}
// Include deleted records so restoring a tombstone cannot create a cycle.
// Missing targets remain unresolved; new links are separately checked at write time.
export function assertTaskGraph(items:Item[]){
  const byId=new Map(items.map(i=>[i.id,i]));
  const counts=new Map<string,number>(), followers=new Map<string,string[]>();
  for(const item of items){
    if(item.kind!=="task"){
      if(hasSchedule(item))throw new Error("Planning fields require tasks");
      continue;
    }
    const ids=item.prerequisiteTaskIds??[];
    if(ids.length>20||new Set(ids).size!==ids.length||ids.includes(item.id))throw new Error("Invalid prerequisites");
    let count=0;
    for(const id of ids){
      const target=byId.get(id);
      if(!target)continue;
      if(target.kind!=="task"||target.workspaceId!==item.workspaceId)throw new Error("Invalid prerequisite target");
      count++;
      const list=followers.get(id)??[];list.push(item.id);followers.set(id,list);
    }
    counts.set(item.id,count);
  }
  const queue=[...counts].filter(([,n])=>n===0).map(([id])=>id);
  for(let k=0;k<queue.length;k++){
    for(const id of followers.get(queue[k]!)??[]){
      const n=counts.get(id)!-1;counts.set(id,n);if(n===0)queue.push(id);
    }
  }
  if(queue.length!==counts.size)throw new Error("Cyclic task prerequisites");
}
