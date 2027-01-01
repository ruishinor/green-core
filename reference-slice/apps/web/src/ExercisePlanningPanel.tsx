import { ActionButton } from "./ui/ActionButton.tsx";
import {useEffect,useRef,useState} from "react";
import {liveQuery} from "dexie";
import type {GreenCoreDB,LocalItem} from "./local-db.ts";
import {PreparednessDB} from "./preparedness.ts";
import {ExerciseTemplate,ExerciseAssignment,EXERCISE_ROLES,type ExerciseTemplateInput} from "./exercise-planning-types.ts";
import {saveExerciseTemplate,deleteExerciseTemplate,saveExerciseAssignment,deleteExerciseAssignment} from "./exercise-planning.ts";
import {t} from "./i18n.ts";

export function ExercisePlanningPanel({db,items,disabled,onApply,onBusy}:{db:GreenCoreDB;items:readonly LocalItem[];disabled:boolean;onApply:(prep:PreparednessDB,row:ExerciseTemplate)=>Promise<{added:LocalItem[];skipped:number}>;onBusy:(busy:boolean)=>void}){
 const [prep]=useState(()=>new PreparednessDB("exercise"));
 const [templates,setTemplates]=useState<ExerciseTemplate[]>([]),[assignments,setAssignments]=useState<ExerciseAssignment[]>([]);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[failed,setFailed]=useState(false);
 const [editing,setEditing]=useState<ExerciseTemplate>(),[label,setLabel]=useState(""),[category,setCategory]=useState<ExerciseTemplateInput["category"]>("community"),[taskText,setTaskText]=useState("");
 const [taskId,setTaskId]=useState(""),[role,setRole]=useState<ExerciseAssignment["role"]>("teamA"),[expected,setExpected]=useState<ExerciseAssignment>();
 const [confirm,setConfirm]=useState<string>();
 const lock=useRef(false);
 useEffect(()=>{
  const sub=liveQuery(async()=>({templates:(await prep.templates.toArray()).map(v=>ExerciseTemplate.parse(v)),assignments:(await prep.assignments.toArray()).map(v=>ExerciseAssignment.parse(v))})).subscribe({
    next:data=>{setTemplates(data.templates);setAssignments(data.assignments);setReady(true);},
    error:()=>{setReady(false);setFailed(true);setMessage(t.exercisePlanningFailed);}
  });
  return()=>{sub.unsubscribe();prep.close();};
 },[prep]);
 const tasks=items.filter(row=>!row.deleted&&row.kind==="task");
 const available=tasks.filter(row=>!assignments.some(a=>a.taskId===row.id)||row.id===expected?.taskId);
 const blocked=disabled||busy||!ready;
 const run=async(work:()=>Promise<string>)=>{
  if(lock.current||blocked)return;
  lock.current=true;setBusy(true);onBusy(true);setFailed(false);setMessage("");
  try{setMessage(await work());}catch{setFailed(true);setMessage(t.exercisePlanningFailed);}
  finally{lock.current=false;setBusy(false);onBusy(false);}
 };
 const resetTemplate=()=>{setEditing(undefined);setLabel("");setTaskText("");setCategory("community");setConfirm(undefined);};
 const resetAssignment=()=>{setExpected(undefined);setTaskId("");setRole("teamA");setConfirm(undefined);};
 return <details className="preparedness-panel">
  <summary>{t.exercisePlanning}</summary><p>{t.exercisePlanningDisclosure}</p>
  <fieldset disabled={blocked}><legend>{editing?t.exerciseTemplateEdit:t.exerciseTemplateAdd}</legend>
   <label>{t.exerciseTemplateName}<input value={label} maxLength={100} onChange={e=>setLabel(e.target.value)}/></label>
   <label>{t.exerciseTemplateCategory}<select value={category} onChange={e=>setCategory(e.target.value as ExerciseTemplateInput["category"])}>{(["household","community","activity"] as const).map(value=><option key={value} value={value}>{t.exerciseTemplateCategories[value]}</option>)}</select></label>
   <label>{t.exerciseTemplateTasks}<textarea rows={4} maxLength={4200} value={taskText} onChange={e=>setTaskText(e.target.value)}/></label>
   <ActionButton icon="save" label={t.save} onPress={()=>void run(async()=>{await saveExerciseTemplate(prep,{label,category,tasks:taskText.split(/\r?\n/).map(v=>v.trim()).filter(Boolean)},editing);resetTemplate();return t.exercisePlanningSaved;})}/>
   {editing&&<button onClick={resetTemplate}>{t.cancel}</button>}
  </fieldset>
  <ul>{templates.map(row=><li key={row.id}><strong>{row.label}</strong><p>{t.exerciseTemplateCategories[row.category]} · {row.tasks.length}</p><ol>{row.tasks.map((task,i)=><li key={i}>{task}</li>)}</ol>
    <div className="row-buttons"><button disabled={blocked} onClick={()=>void run(async()=>{const result=await onApply(prep,row);return t.templateResult(result.added.length,result.skipped);})}>{t.exerciseTemplateApply}</button>
    <button disabled={blocked} onClick={()=>{setEditing(row);setLabel(row.label);setCategory(row.category);setTaskText(row.tasks.join("\n"));setConfirm(undefined);}}>{t.edit}</button>
    <button disabled={blocked} onClick={()=>setConfirm("template:"+row.id)}>{t.delete}</button>
    {confirm==="template:"+row.id&&<><button disabled={blocked} onClick={()=>void run(async()=>{await deleteExerciseTemplate(prep,row);if(editing?.id===row.id)resetTemplate();setConfirm(undefined);return t.preparednessDeleted;})}>{t.preparednessConfirmDelete}</button><button disabled={blocked} onClick={()=>setConfirm(undefined)}>{t.cancel}</button></>}</div>
  </li>)}</ul>
  <fieldset disabled={blocked}><legend>{expected?t.exerciseAssignmentEdit:t.exerciseAssignmentAdd}</legend><p>{t.exerciseAssignmentDisclosure}</p>
   <label>{t.exerciseAssignmentTask}<select disabled={!!expected} value={taskId} onChange={e=>setTaskId(e.target.value)}><option value="">{t.chooseTask}</option>{available.map(row=><option key={row.id} value={row.id}>{row.title||t.untitled("task")}</option>)}</select></label>
   <label>{t.exerciseAssignmentRole}<select value={role} onChange={e=>setRole(e.target.value as ExerciseAssignment["role"])}>{EXERCISE_ROLES.map(value=><option key={value} value={value}>{t.exerciseRoles[value]}</option>)}</select></label>
   <ActionButton icon="save" label={t.save} isDisabled={!taskId} onPress={()=>void run(async()=>{await saveExerciseAssignment(prep,db,taskId,role,expected);resetAssignment();return t.exercisePlanningSaved;})}/>
   {expected&&<button onClick={resetAssignment}>{t.cancel}</button>}
  </fieldset>
  <ul>{assignments.map(row=>{const task=tasks.find(item=>item.id===row.taskId);return <li key={row.taskId}><strong>{task?.title||t.prerequisiteUnavailable}</strong><p>{t.exerciseRoles[row.role]} · {task?t.workStatuses[task.workStatus]:t.prerequisiteUnavailable}</p>
   <div className="row-buttons"><button disabled={blocked||!task} onClick={()=>{setExpected(row);setTaskId(row.taskId);setRole(row.role);setConfirm(undefined);}}>{t.edit}</button>
   <button disabled={blocked} onClick={()=>setConfirm("assignment:"+row.taskId)}>{t.delete}</button>
   {confirm==="assignment:"+row.taskId&&<><button disabled={blocked} onClick={()=>void run(async()=>{await deleteExerciseAssignment(prep,row);if(expected?.taskId===row.taskId)resetAssignment();setConfirm(undefined);return t.preparednessDeleted;})}>{t.preparednessConfirmDelete}</button><button disabled={blocked} onClick={()=>setConfirm(undefined)}>{t.cancel}</button></>}</div>
  </li>;})}</ul>
  {message&&<p role={failed?"alert":"status"}>{message}</p>}
 </details>;
}
