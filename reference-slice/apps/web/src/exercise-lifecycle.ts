import type {PreparednessDB} from "./preparedness.ts";
import {preparednessDbName} from "./preparedness.ts";
export const RETENTION_KEY="exerciseRetentionUntil";
export function retentionDate(value:unknown):string|null {
 if(value===null||value===undefined)return null;
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw Error("Invalid retention date");
 const date=new Date(value+"T00:00:00Z");
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)throw Error("Invalid retention date");
 return value;
}
export function retentionDue(value:string|null,now=new Date()):boolean {
 return value!==null&&now.toISOString().slice(0,10)>=value;
}

export async function readExerciseRetention(db:PreparednessDB){
 if(db.name!==preparednessDbName("exercise"))throw Error("Wrong exercise scope");
 return retentionDate((await db.preferences.get(RETENTION_KEY))?.value);
}
export async function saveExerciseRetention(db:PreparednessDB,value:unknown){
 if(db.name!==preparednessDbName("exercise"))throw Error("Wrong exercise scope");
 const date=retentionDate(value);
 if(date===null)await db.preferences.delete(RETENTION_KEY);else await db.preferences.put({key:RETENTION_KEY,value:date});
 return date;
}
