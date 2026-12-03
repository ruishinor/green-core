import type { GreenCoreDB } from "./local-db.ts";
export const WORKSPACE_NAME_KEY="workspaceName";
export function validWorkspaceName(value:unknown):value is string {
 return typeof value==="string"&&value.length>0&&value.length<=80&&value.trim()===value&&!/[\u0000-\u001f\u007f]/u.test(value);
}
export async function readWorkspaceName(db:GreenCoreDB):Promise<string>{
 const row=await db.meta.get(WORKSPACE_NAME_KEY);
 if(!row)return "";
 if(!validWorkspaceName(row.value))throw Error("Invalid workspace name");
 return row.value;
}
export async function saveWorkspaceName(db:GreenCoreDB,input:string){
 const name=input.trim();
 if(name&&!validWorkspaceName(name))throw Error("Invalid workspace name");
 if(name)await db.meta.put({key:WORKSPACE_NAME_KEY,value:name});
 else await db.meta.delete(WORKSPACE_NAME_KEY);
 return name;
}
