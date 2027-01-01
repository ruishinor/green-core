import {useEffect,useState} from "react";
import {liveQuery} from "dexie";
import {PreparednessDB,preparednessDbName,readPreparedness} from "./preparedness.ts";
import {GreenCoreDB} from "./local-db.ts";
import {EXERCISE_DATABASE_NAME,type WorkspaceMode} from "./workspace-mode.ts";
import {PERSONAL_WORKSPACE_ID} from "@gc/domain";
import {preparednessFeatures,renderPreparednessPreview,type PreviewData} from "./preparedness-overlay.ts";
import type {MapCore} from "./map-core.ts";
const empty=():PreviewData=>({type:"FeatureCollection",features:[]});

// Listing names does not create the exercise databases, open records or
// cross the opt-in boundary. Older browsers can still offer the switch.
export function useExerciseAvailable(open:boolean, enabled:boolean) {
 const [available, setAvailable] = useState(false);
 useEffect(() => {
  if (!open || enabled) return;
  let active = true;
  void (async () => {
   try {
    const names = await indexedDB.databases();
    if (active) setAvailable(names.some(db => db.name === EXERCISE_DATABASE_NAME || db.name === preparednessDbName("exercise")));
   } catch { if (active) setAvailable(true); }
  })();
  return () => { active = false; };
 }, [open, enabled]);
 return enabled || available;
}

export function usePreparednessOverlay(core:MapCore|null,ready:boolean,mode:WorkspaceMode,showPlaces:boolean,showExercise:boolean){
 const [hasExercise,setHasExercise]=useState<boolean|null>(null);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{
  if(!ready||!core)return;
  let active=true;setFailed(false);setHasExercise(null);
  const subs:{unsubscribe:()=>void}[]=[];
  const databases:{close:()=>void}[]=[];
  function render(id:"gc-private-places"|"gc-exercise-preview",data:PreviewData){
   if(!active)return;
   try{renderPreparednessPreview(core!,id,data);}catch{setFailed(true);}
  }
  function fail(id:"gc-private-places"|"gc-exercise-preview"){render(id,empty());if(active)setFailed(true);}
  // Always clear both before enabling the chosen projections. A later
  // emission from an unsubscribed observer cannot restore hidden data.
  if(core.map.getSource("gc-private-places"))render("gc-private-places",empty());
  if(core.map.getSource("gc-exercise-preview"))render("gc-exercise-preview",empty());
  if(showPlaces){
   const db=new PreparednessDB(mode);databases.push(db);
   const id=mode==="exercise"?"gc-exercise-preview":"gc-private-places";
   subs.push(liveQuery(async()=>preparednessFeatures(await readPreparedness(db))).subscribe({next:data=>render(id,data),error:()=>fail(id)}));
  }
  if(mode==="personal"&&showExercise){
   const db=new GreenCoreDB(EXERCISE_DATABASE_NAME),prep=new PreparednessDB("exercise");databases.push(db,prep);
   subs.push(liveQuery(async()=>preparednessFeatures(await readPreparedness(prep),await db.items.where("workspaceId").equals(PERSONAL_WORKSPACE_ID).toArray())).subscribe({next:data=>{
    if(active)setHasExercise(data.features.length>0);
    render("gc-exercise-preview",data);
   },error:()=>fail("gc-exercise-preview")}));
  }
  return()=>{active=false;for(const s of subs)s.unsubscribe();for(const db of databases)db.close();};
 },[core,ready,mode,showPlaces,showExercise]);
 return {failed,hasExercise};
}
