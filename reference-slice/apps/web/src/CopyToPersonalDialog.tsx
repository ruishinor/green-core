// "Kopier til Mitt kart" (GC-ADR-005 A32): choose items on a group's map and make independent copies on
// the personal map on this device. Nothing changes in the group; nothing is sent anywhere.
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "react-aria-components";
import type { LocalItem } from "./local-db.ts";
import { GreenCoreDB } from "./local-db.ts";
import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";
import { KindIcon } from "./KindIcon.tsx";
import { CommIcon } from "./comm-icons.tsx";
import { copyGroupItemsToPersonal } from "./repo.ts";
import { st } from "./share-i18n.ts";
import { t, getLanguage } from "./i18n.ts";
import { groupUrl } from "./workspace-context.ts";
import { geometryText } from "./geometry-thumb.tsx";
import { workspaceDbName } from "./workspace-mode.ts";

export function CopyToPersonalDialog({ groupId, groupName, items, initial, onClose }: {
  groupId: string; groupName: string; items: readonly LocalItem[]; initial: readonly string[]; onClose: () => void;
}) {
  const w = st();
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useMemo(() => items.filter(i => !i.deleted && i.workspaceId === groupId), [items, groupId]);
  const [chosen, setChosen] = useState<string[]>(() => initial.filter(id => list.some(i => i.id === id)));
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const close = () => { if (!busy) onClose(); };
  const backdrop = useBackdropClose(close, () => !busy);
  const picked = list.filter(i => chosen.includes(i.id));
  const all = list.length > 0 && list.every(i => chosen.includes(i.id));
  const shown = query ? list.filter(i => (i.title || t.untitled(i.kind)).toLocaleLowerCase().includes(query.toLocaleLowerCase())) : list;
  const lang = getLanguage() === "en" ? "en" : "nb";
  async function copy() {
    if (busy || !picked.length) return;
    setBusy(true); setFailed(false);
    const personal = new GreenCoreDB(workspaceDbName("personal"));
    // Where the copies came from, as words only the person sees and can change (A35): the group's name and
    // today's date, never the group's id or who made the originals.
    const origin = `${groupName} · ${new Date().toLocaleDateString(lang === "en" ? "en-GB" : "nb-NO", { day: "numeric", month: "short", year: "numeric" })}`;
    try { setDone((await copyGroupItemsToPersonal(personal, groupId, picked, origin)).length); }
    catch { setFailed(true); }
    finally { personal.close(); setBusy(false); }
  }
  return <dialog ref={dialog} className="archive-dialog share-dialog copy-personal-dialog" aria-labelledby="copy-personal-title" aria-busy={busy || undefined}
    onCancel={e => { e.preventDefault(); close(); }} {...backdrop}>
    <DialogHead id="copy-personal-title" title={w.copyToMyMap} onClose={close} isDisabled={busy}/>
    {done !== null ? <div className="share-outcome">
      <p role="status" className="share-line"><CommIcon name="done" size={20} className="ok"/>{w.copiedToMyMap(done)}</p>
      <div className="row-buttons">
        <a className="button-link" href={groupUrl(location.href, null)}>{w.openMyMap}</a>
        <Button className="primary" onPress={close}>{t.close}</Button>
      </div>
    </div> : <>
      <fieldset className="comm-people share-items" disabled={busy}>
        <div className="comm-people-head"><legend>{w.elements}</legend>
          {list.length > 1 && <Button className="link-button" onPress={() => setChosen(all ? [] : list.map(i => i.id))}>{all ? w.clearAll : w.selectAll}</Button>}
        </div>
        {list.length > 8 && <label className="gc-field comm-search"><span className="visually-hidden">{w.search}</span>
          <input type="search" placeholder={w.search} value={query} onChange={e => setQuery(e.target.value)}/></label>}
        <div className="comm-people-list">
          {shown.map(item => {
            const on = chosen.includes(item.id), summary = item.note || geometryText(item.geometry, lang);
            return <div key={item.id} className="share-item" data-copy-item={item.id}><div className="share-item-row">
              <label className="comm-check share-item-pick">
                <input type="checkbox" checked={on} onChange={e => setChosen(e.target.checked ? [...chosen, item.id] : chosen.filter(x => x !== item.id))}/>
                <KindIcon kind={item.kind}/>
                <span className="share-item-text"><span>{item.title || t.untitled(item.kind)}</span>
                  {summary && <span className="meta-line share-item-summary">{summary}</span>}</span>
              </label>
            </div></div>;
          })}
        </div>
      </fieldset>
      <p className="comm-audience" aria-live="polite"><CommIcon name="person" size={16}/>{picked.length ? w.willCopy(picked.length) : w.noneChosen}</p>
      {failed && <p className="gc-field-error" role="alert">{w.copyFailed}</p>}
      <div className="row-buttons share-actions">
        <Button isDisabled={busy} onPress={close}>{t.cancel}</Button>
        <Button className="primary" isDisabled={busy || !picked.length} onPress={() => void copy()}>{w.copy}</Button>
      </div>
    </>}
  </dialog>;
}
