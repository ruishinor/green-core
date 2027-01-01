import { useEffect, useRef, useState } from "react";
import type { GreenCoreDB } from "./local-db.ts";
import { exportPersonalArchive, restorePersonalArchive, ArchiveRestoreError, MAX_ARCHIVE_BYTES } from "./workspace-archive.ts";
import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";
import { t } from "./i18n.ts";
import { HelpHint } from "./HelpHint.tsx";
import { FileChoice } from "./ui/FileChoice.tsx";

export function ArchiveDialog({ db, onClose, onRestored }: { db: GreenCoreDB; onClose: () => void; onRestored: () => Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const lock = useRef(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  async function run(action: "export" | "restore") {
    if (lock.current) return;
    lock.current = true; setBusy(true); setMessage(""); setError(false);
    try {
      if (action === "export") {
        const text = await exportPersonalArchive(db);
        const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        const a = document.createElement("a");
        a.href = url; a.download = "green-core-workspace.json";
        document.body.append(a);
        try { a.click(); } finally { a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); }
        setMessage(t.archiveDownloaded);
      } else {
        if (!file || file.size > MAX_ARCHIVE_BYTES) throw new ArchiveRestoreError("invalid", "invalid file size");
        await restorePersonalArchive(db, await file.text());
        setFile(null);
        if (fileInput.current) fileInput.current.value = "";
        try { await onRestored(); setMessage(t.archiveRestored); }
        catch { setMessage(t.archiveRestoreRefresh); }
      }
    } catch (failure) {
      setError(true);
      setMessage(failure instanceof ArchiveRestoreError ? (failure.reason === "not-empty" ? t.archiveNotEmpty : t.archiveInvalid) : t.archiveError);
    }
    finally { lock.current = false; setBusy(false); }
  }
  const backdrop = useBackdropClose(onClose, () => !lock.current);
  return <dialog ref={dialog} className="archive-dialog" aria-labelledby="archive-title" {...backdrop}
    onCancel={e => { e.preventDefault(); if (!lock.current) onClose(); }}>
    <DialogHead id="archive-title" title={t.archiveHeading} onClose={onClose} isDisabled={busy}>
      <HelpHint label={t.archiveTitle} text={`${t.archiveDisclosure} ${t.archiveEmptyOnly}`}/></DialogHead>
    <p className="file-notice" id="archive-file-notice">{t.archiveFileNotice}</p>
    <button className="primary archive-download" aria-describedby="archive-file-notice" disabled={busy} onClick={() => void run("export")}><svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>{t.archiveExport}</button>
    <FileChoice ref={fileInput} label={t.archiveFile} accept=".json,application/json" disabled={busy}
      onFile={f => { setFile(f); setMessage(""); setError(false); }}/>
    <button disabled={busy || !file} onClick={() => void run("restore")}>{t.archiveRestore}</button>
    <p role={error ? "alert" : "status"}>{busy ? t.archiveBusy : message}</p>
  </dialog>;
}
