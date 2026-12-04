import { useEffect, useRef, useState } from "react";
import type { GreenCoreDB, LocalItem } from "./local-db.ts";
import { personalDeletedItems, restoreDeletedItem } from "./repo.ts";
import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";
import { t, getLanguage } from "./i18n.ts";

type DeletedRows = Awaited<ReturnType<typeof personalDeletedItems>>;

export function DeletedItemsDialog({ db, onClose, onRestored }: {
  db: GreenCoreDB; onClose: () => void; onRestored: (item: LocalItem) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const [rows, setRows] = useState<DeletedRows | null>(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    dialog.current?.showModal();
    void personalDeletedItems(db).then(
      value => { if (active) { setRows(value); setBusy(false); } },
      () => { if (active) { setError(true); setMessage(t.deletedItemsReadFailed); setBusy(false); } }
    );
    return () => { active = false; };
  }, [db]);

  async function refresh() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(false); setMessage("");
    try { setRows(await personalDeletedItems(db)); }
    catch { setError(true); setMessage(t.deletedItemsReadFailed); }
    finally { lock.current = false; setBusy(false); }
  }

  async function restore(item: LocalItem) {
    if (lock.current || !rows?.some(row => row.item.id === item.id && row.recoverable)) return;
    lock.current = true; setBusy(true); setError(false); setMessage("");
    try {
      const restored = await restoreDeletedItem(db, item.id);
      if (restored) {
        // The repository returned the committed record; do not report a
        // failed refresh as a failed restore or enqueue a second operation.
        setRows(old => old?.filter(row => row.item.id !== item.id) ?? []);
        onRestored(restored);
        setMessage(t.restoreDeletedSuccess);
      } else {
        setRows(old => old?.map(row => row.item.id === item.id ? { ...row, recoverable: false } : row) ?? []);
        setError(true); setMessage(t.restoreDeletedUnavailable);
      }
    } catch { setError(true); setMessage(t.actionFailed); }
    finally { lock.current = false; setBusy(false); }
  }

  const backdrop = useBackdropClose(onClose, () => !lock.current);
  return <dialog ref={dialog} className="archive-dialog" aria-labelledby="deleted-items-title" {...backdrop}
    onCancel={e => { e.preventDefault(); if (!lock.current) onClose(); }}>
    <DialogHead id="deleted-items-title" title={t.deletedItemsTitle} onClose={onClose} isDisabled={busy}/>
    <p>{t.deletedItemsDisclosure}</p>
    {rows?.length === 0 && <p>{t.deletedItemsEmpty}</p>}
    {!!rows?.length && <ul>{rows.map(({ item, recoverable }) => {
      const label = item.title || t.untitled(item.kind);
      return <li key={item.id}>
        <strong>{label}</strong> · {t.kindName(item.kind)}
        <p><time dateTime={item.updatedAt}>{new Date(item.updatedAt).toLocaleString(getLanguage() === "en" ? "en-GB" : "nb-NO")}</time></p>
        {recoverable ? <button disabled={busy} aria-label={t.restoreDeleted + ": " + label}
          onClick={() => void restore(item)}>{t.restoreDeleted}</button> : <p>{t.restoreDeletedUnavailable}</p>}
      </li>;
    })}</ul>}
    <p role={error ? "alert" : "status"}>{busy ? t.deletedItemsLoading : message}</p>
    {error && <button disabled={busy} onClick={() => void refresh()}>{t.retry}</button>}
  </dialog>;
}
