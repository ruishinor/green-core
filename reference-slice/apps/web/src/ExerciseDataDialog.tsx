import { ActionButton } from "./ui/ActionButton.tsx";
import { useEffect, useRef, useState } from "react";
import type { GreenCoreDB } from "./local-db.ts";
import { exportExerciseArchive, restoreExerciseArchive, MAX_ARCHIVE_BYTES } from "./workspace-archive.ts";
import { eraseExerciseData } from "./exercise-data.ts";
import { FileChoice } from "./ui/FileChoice.tsx";
import { t } from "./i18n.ts";
import {PreparednessDB} from "./preparedness.ts";
import {readExerciseRetention,saveExerciseRetention,retentionDue} from "./exercise-lifecycle.ts";
import {HelpHint} from "./HelpHint.tsx";
import {DialogHead,useBackdropClose} from "./ui/CloseButton.tsx";

export function ExerciseDataDialog({ db, onClose, onChanged }: { db: GreenCoreDB; onClose: () => void; onChanged: (erased: boolean) => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null), lock = useRef(false);
  const [busy, setBusy] = useState(false), [confirmed, setConfirmed] = useState(false);
  const [file, setFile] = useState<File | null>(null), [message, setMessage] = useState(""), [failed, setFailed] = useState(false);
  const [reloadRequired,setReloadRequired]=useState(false);
  const [date,setDate]=useState(""),[stored,setStored]=useState<string|null>(null),[retentionReady,setRetentionReady]=useState(false);
  useEffect(() => {
    dialog.current?.showModal();
    const prep=new PreparednessDB("exercise");let active=true;
    void readExerciseRetention(prep).then(value=>{if(active){setStored(value);setDate(value??"");setRetentionReady(true);}}).catch(()=>{if(active){setRetentionReady(true);setFailed(true);setMessage(t.exerciseDataFailed);}}).finally(()=>prep.close());
    return()=>{active=false;};
  }, []);
  async function run(action: "backup" | "restore" | "erase" | "retention") {
    if (lock.current || reloadRequired || (action === "erase" && !confirmed)) return;
    lock.current = true; setBusy(true); setFailed(false); setMessage("");
    try {
      if(action==="retention"){
        const prep=new PreparednessDB("exercise");
        try{setStored(await saveExerciseRetention(prep,date||null));setMessage(t.exerciseRetentionSaved);}
        finally{prep.close();}
      } else if (action === "backup") {
        const text = await exportExerciseArchive(db);
        const url = URL.createObjectURL(new Blob([text], {type:"application/json"}));
        const link = document.createElement("a");
        link.href = url; link.download = "green-core-OVELSE-sikkerhetskopi.json";
        document.body.append(link);
        try { link.click(); } finally { link.remove(); setTimeout(()=>URL.revokeObjectURL(url), 30000); }
        setMessage(t.archiveDownloaded);
      } else {
        if (action === "restore") {
          if (!file || file.size > MAX_ARCHIVE_BYTES) throw new Error("Invalid file size");
          await restoreExerciseArchive(db, await file.text(), localStorage); setFile(null);
        } else {
          await eraseExerciseData(db, localStorage); setConfirmed(false);setStored(null);setDate("");
        }
        try { await onChanged(action === "erase"); setMessage(action === "erase" ? t.exerciseErased : t.archiveRestored); }
        catch { setFailed(true);setReloadRequired(true);setMessage(t.exerciseRefresh); }
      }
    } catch {
      setFailed(true);setMessage(action === "erase" ? t.exerciseEraseFailed : t.exerciseDataFailed);
      // Cross-store erasure may have partially committed. Never return to a stale editor.
      if(action==="erase"){setConfirmed(false);setReloadRequired(true);}
    }
    finally { lock.current = false; setBusy(false); }
  }
  const canClose=()=>!lock.current&&!reloadRequired;
  const backdrop=useBackdropClose(onClose,canClose);
  return <dialog ref={dialog} className="archive-dialog exercise-data" aria-labelledby="exercise-data-title" {...backdrop} onCancel={event=>{event.preventDefault();if(confirmed){setConfirmed(false);return;}if(canClose())onClose();}}>
    <DialogHead id="exercise-data-title" title={t.exerciseDataTitle} onClose={onClose} isDisabled={busy||reloadRequired}/>
    <section className="gc-section" aria-labelledby="exercise-recovery-title">
      <div className="section-head"><HelpHint label={t.exerciseRecoveryHeading} text={t.exerciseDataDisclosure}><h3 id="exercise-recovery-title">{t.exerciseRecoveryHeading}</h3></HelpHint></div>
      <button disabled={busy||reloadRequired} onClick={()=>void run("backup")}>{t.exerciseBackup}</button>
      <div className="inline-row"><FileChoice label={t.exerciseBackupFile} accept=".json,application/json" disabled={busy||reloadRequired} onFile={f=>setFile(f)}/>
      <button disabled={busy||reloadRequired||!file} onClick={()=>void run("restore")}>{t.exerciseRestore}</button></div>
    </section>
    <section className="gc-section" aria-labelledby="exercise-history-title">
      <div className="section-head"><HelpHint label={t.exerciseHistoryHeading} text={t.exerciseRetentionDisclosure}><h3 id="exercise-history-title">{t.exerciseHistoryHeading}</h3></HelpHint></div>
      {stored&&retentionDue(stored)&&<p role="status">{t.exerciseRetentionDue}</p>}
      <div className="inline-row"><label>{t.exerciseRetentionDate}<input type="date" value={date} disabled={!retentionReady||busy||reloadRequired} onChange={e=>setDate(e.target.value)}/></label>
      <ActionButton icon="save" label={t.exerciseRetentionSave} isDisabled={!retentionReady||busy||reloadRequired} onPress={()=>void run("retention")}/></div>
    </section>
    <section className="gc-section" aria-labelledby="exercise-erase-title">
      <div className="section-head"><HelpHint label={t.exerciseEraseTitle} text={t.exerciseEraseDisclosure}><h3 id="exercise-erase-title">{t.exerciseEraseTitle}</h3></HelpHint></div>
      {!confirmed?<button className="danger" disabled={busy||reloadRequired} onClick={()=>setConfirmed(true)}>{t.exerciseErase}</button>
      :<div className="confirm-box" role="group" aria-labelledby="exercise-erase-question">
        <p id="exercise-erase-question"><strong>{t.exerciseEraseQuestion}</strong> {t.cannotUndo}</p>
        <div className="row-buttons"><button className="danger" disabled={busy||reloadRequired} onClick={()=>void run("erase")}>{t.delete}</button>
        <button disabled={busy} onClick={()=>setConfirmed(false)}>{t.cancel}</button></div>
      </div>}
    </section>
    <p role={failed?"alert":"status"}>{busy?t.archiveBusy:message}</p>
    {reloadRequired&&<button onClick={()=>location.reload()}>{t.exerciseReload}</button>}
  </dialog>;
}
