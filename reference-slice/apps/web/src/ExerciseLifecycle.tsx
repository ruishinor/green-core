import {useEffect,useRef,useState} from "react";
import {GreenCoreDB} from "./local-db.ts";
import {PreparednessDB} from "./preparedness.ts";
import {EXERCISE_DATABASE_NAME} from "./workspace-mode.ts";
import {eraseExerciseStores,retentionDate,retentionDue,RETENTION_KEY,withExerciseExclusive} from "./exercise-lifecycle.ts";
import {t} from "./i18n.ts";

export function ExerciseLifecycle(){
 const [date,setDate]=useState(""),[stored,setStored]=useState<string|null>(null);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[confirmed,setConfirmed]=useState(false),[status,setStatus]=useState(""),[failed,setFailed]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{let active=true;const db=new GreenCoreDB(EXERCISE_DATABASE_NAME);
  void db.meta.get(RETENTION_KEY).then(row=>{if(active){const value=retentionDate(row?.value);setStored(value);setDate(value??"");setReady(true);}}).catch(()=>{if(active){setReady(true);setFailed(true);setStatus(t.exerciseLifecycleFailed);}}).finally(()=>db.close());
  return()=>{active=false;};
 },[]);
 async function run(erase:boolean){
  if(lock.current||!ready||(erase&&!confirmed))return;
  lock.current=true;setBusy(true);setFailed(false);setStatus("");
  try{
   await withExerciseExclusive(async()=>{
    const db=new GreenCoreDB(EXERCISE_DATABASE_NAME),prep=new PreparednessDB("exercise");
    try{
     if(erase){await eraseExerciseStores(db,prep,localStorage);setDate("");setStored(null);setConfirmed(false);}
     else{const value=retentionDate(date||null);if(value===null)await db.meta.delete(RETENTION_KEY);else await db.meta.put({key:RETENTION_KEY,value});setStored(value);}
    }finally{db.close();prep.close();}
   });
   setStatus(erase?t.exerciseErased:t.exerciseRetentionSaved);
  }catch{setFailed(true);setStatus(t.exerciseLifecycleFailed);}
  finally{lock.current=false;setBusy(false);}
 }
 return <details><summary>{t.exerciseLifecycle}</summary>
   <p>{t.exerciseRetentionDisclosure}</p>
   {stored&&retentionDue(stored)&&<p role="status">{t.exerciseRetentionDue}</p>}
   <label>{t.exerciseRetentionDate}<input type="date" value={date} disabled={!ready||busy} onChange={e=>setDate(e.target.value)}/></label>
   <button disabled={!ready||busy||!navigator.locks} onClick={()=>void run(false)}>{t.exerciseRetentionSave}</button>
   <p>{t.exerciseEraseDisclosure}</p>
   <label><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>{t.exerciseEraseConfirm}</label>
   <button className="danger" disabled={!ready||busy||!confirmed||!navigator.locks} onClick={()=>void run(true)}>{t.exerciseErase}</button>
   {!navigator.locks&&<p>{t.exerciseLockUnavailable}</p>}
   {status&&<p role={failed?"alert":"status"}>{status}</p>}
 </details>;
}
