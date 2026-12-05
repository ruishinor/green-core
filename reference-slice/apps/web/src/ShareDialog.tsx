// "Del med gruppe": choose a group and the items, see what goes along, then share copies.
// Nothing leaves the personal map before "Del kopi"; closing or Avbryt sends nothing.
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "react-aria-components";
import type { GroupIcon } from "@gc/domain";
import type { LocalItem } from "./local-db.ts";
import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";
import { KindIcon } from "./KindIcon.tsx";
import { CommIcon, groupIcon } from "./comm-icons.tsx";
import { createAccountDatabase } from "./account-db.ts";
import { browserSync, personalValues, shareToGroup, shareable, type ShareOutcome } from "./share.ts";
import { st } from "./share-i18n.ts";
import { t } from "./i18n.ts";
import { groupUrl } from "./workspace-context.ts";

export interface ShareGroup { id: string; name: string; icon: GroupIcon }
const LAST_GROUP = "gc-share-last-group";

export function ShareDialog({ accountId, groups, items, initial, onClose }: {
  accountId: string; groups: readonly ShareGroup[]; items: readonly LocalItem[]; initial: readonly string[]; onClose: () => void;
}) {
  const w = st();
  const dialog = useRef<HTMLDialogElement>(null);
  const lock = useRef(false);
  const list = useMemo(() => shareable(items), [items]);
  const [groupId, setGroupId] = useState(() => {
    let last: string | null = null; try { last = localStorage.getItem(LAST_GROUP); } catch { /* none */ }
    return groups.find(g => g.id === last)?.id ?? groups[0]?.id ?? "";
  });
  const [chosen, setChosen] = useState<string[]>(() => initial.filter(id => list.some(i => i.id === id)));
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<(ShareOutcome & { group: ShareGroup }) | null>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const close = () => { if (!lock.current) onClose(); };
  const backdrop = useBackdropClose(close, () => !lock.current);
  const group = groups.find(g => g.id === groupId) ?? null;
  const shown = query ? list.filter(i => (i.title || t.untitled(i.kind)).toLocaleLowerCase().includes(query.toLocaleLowerCase())) : list;
  const all = list.length > 0 && list.every(i => chosen.includes(i.id));
  const picked = list.filter(i => chosen.includes(i.id));

  async function share() {
    if (lock.current || !group || !picked.length) return;
    lock.current = true; setBusy(true);
    const db = createAccountDatabase(accountId);
    try {
      const result = await shareToGroup(db, group.id, picked, browserSync());
      try { localStorage.setItem(LAST_GROUP, group.id); } catch { /* convenience only */ }
      setOutcome({ ...result, group });
    } finally { db.close(); lock.current = false; setBusy(false); }
  }

  return <dialog ref={dialog} className="archive-dialog share-dialog" aria-labelledby="share-title" aria-busy={busy || undefined}
    onCancel={e => { e.preventDefault(); close(); }} {...backdrop}>
    <DialogHead id="share-title" title={w.shareWithGroup} onClose={close} isDisabled={busy}/>
    {outcome ? <div className="share-outcome">
      <p role={outcome.state === "failed" ? "alert" : "status"}>
        {outcome.state === "shared" ? w.shared(outcome.group.name) : outcome.state === "queued" ? w.queued(outcome.group.name) : w.shareFailed}
      </p>
      <div className="row-buttons">
        {outcome.state !== "failed" && <a className="button-link" href={groupUrl(location.href, outcome.group.id)}>
          <CommIcon name={groupIcon(outcome.group.icon)} size={18}/>{w.openGroupMap(outcome.group.name)}</a>}
        <Button className="primary" onPress={close}>{t.close}</Button>
      </div>
    </div> : <>
      <label className="gc-field share-group">{w.group}
        <select value={groupId} disabled={busy} onChange={e => setGroupId(e.target.value)}>
          {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
      </label>
      {list.length === 0 ? <p>{w.noElements}</p> : <fieldset className="comm-people share-items" disabled={busy}>
        <div className="comm-people-head"><legend>{w.elements}</legend>
          {list.length > 1 && <Button className="link-button" onPress={() => setChosen(all ? [] : list.map(i => i.id))}>{all ? w.clearAll : w.selectAll}</Button>}
        </div>
        {list.length > 8 && <label className="gc-field comm-search"><span className="visually-hidden">{w.search}</span>
          <input type="search" placeholder={w.search} value={query} onChange={e => setQuery(e.target.value)}/></label>}
        <div className="comm-people-list">
          {shown.map(item => {
            const on = chosen.includes(item.id);
            const kept = on ? personalValues(item) : [];
            return <label key={item.id} className="comm-check share-item" data-share-item={item.id}>
              <input type="checkbox" checked={on} onChange={e => setChosen(e.target.checked ? [...chosen, item.id] : chosen.filter(x => x !== item.id))}/>
              <KindIcon kind={item.kind}/>
              <span className="share-item-text">
                <span>{item.title || t.untitled(item.kind)}</span>
                {on && item.note && <span className="meta-line">{item.note.length > 80 ? item.note.slice(0, 80) + "…" : item.note}</span>}
                {kept.length > 0 && <span className="meta-line share-kept">{w.notShared(kept.map(k => w.fieldNames[k] ?? k).join(", "))}</span>}
              </span>
            </label>;
          })}
        </div>
      </fieldset>}
      <p className="comm-audience" aria-live="polite"><CommIcon name="share" size={16}/>
        {picked.length && group ? w.willShare(picked.length, group.name) : w.noneChosen}</p>
      <div className="row-buttons share-actions">
        <Button isDisabled={busy} onPress={close}>{t.cancel}</Button>
        <Button className="primary" isDisabled={busy || !picked.length || !group} aria-busy={busy || undefined} onPress={() => void share()}>{busy ? w.sharing : w.shareCopy}</Button>
      </div>
    </>}
  </dialog>;
}
