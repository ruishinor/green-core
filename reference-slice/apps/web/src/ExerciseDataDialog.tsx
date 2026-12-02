import { useEffect, useRef, useState } from "react";
import type { GreenCoreDB } from "./local-db.ts";
import { exportExerciseArchive, restoreExerciseArchive, MAX_ARCHIVE_BYTES } from "./workspace-archive.ts";
import { eraseExerciseData } from "./exercise-data.ts";
import { t } from "./i18n.ts";

export function ExerciseDataDialog({ db, onClose, onChanged }: { db: GreenCoreDB; onClose: () => void; onChanged: (erased: boolean) => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null), lock = useRef(false);
  const [busy, setBusy] = useState(false), [confirmed, setConfirmed] = useState(false);
  const [file, setFile] = useState<File | null>(null), [message, setMessage] = useState(""), [failed, setFailed] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  async function run(action: "backup" | "restore" | "erase") {
    if (lock.current || (action === "erase" && !confirmed)) return;
    lock.current = true; setBusy(true); setFailed(false); setMessage("");
    try {
      if (action === "backup") {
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
          await eraseExerciseData(db, localStorage); setConfirmed(false);
        }
        try { await onChanged(action === "erase"); setMessage(action === "erase" ? t.exerciseErased : t.archiveRestored); }
        catch { setMessage(t.exerciseRefresh); }
      }
    } catch { setFailed(true); setMessage(action === "erase" ? t.exerciseEraseFailed : t.exerciseDataFailed); }
    finally { lock.current = false; setBusy(false); }
  }
  return <dialog ref={dialog} className="archive-dialog" aria-labelledby="exercise-data-title" onCancel={event=>{event.preventDefault();if(!lock.current)onClose();}}>
    <h2 id="exercise-data-title">{t.exerciseDataTitle}</h2>
    <p>{t.exerciseDataDisclosure}</p>
    <button disabled={busy} onClick={()=>void run("backup")}>{t.exerciseBackup}</button>
    <label>{t.exerciseBackupFile}<input type="file" accept=".json,application/json" disabled={busy} onChange={event=>setFile(event.currentTarget.files?.[0]??null)}/></label>
    <button disabled={busy||!file} onClick={()=>void run("restore")}>{t.exerciseRestore}</button>
    <h3>{t.exerciseEraseTitle}</h3><p>{t.exerciseEraseDisclosure}</p>
    <label><input type="checkbox" checked={confirmed} disabled={busy} onChange={event=>setConfirmed(event.target.checked)}/>{t.exerciseEraseConfirm}</label>
    <button className="danger" disabled={busy||!confirmed} onClick={()=>void run("erase")}>{t.exerciseErase}</button>
    <p role={failed?"alert":"status"}>{busy?t.archiveBusy:message}</p>
    <button disabled={busy} onClick={onClose}>{t.close}</button>
  </dialog>;
}
