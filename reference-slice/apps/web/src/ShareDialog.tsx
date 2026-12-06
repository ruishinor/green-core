// "Del med gruppe": choose a group and the items, see what goes along, then share copies.
// Nothing leaves the personal map before "Del kopi"; closing or Avbryt sends nothing.
// Each row opens to show exactly what its copy will carry (computed by the same function that makes
// the copy), with a switch to leave out the note and planning values.
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "react-aria-components";
import { newItemFields, type GroupIcon, type ItemFields, type ShareOptionalField } from "@gc/domain";
import type { LocalItem } from "./local-db.ts";
import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";
import { KindIcon } from "./KindIcon.tsx";
import { CommIcon, groupIcon } from "./comm-icons.tsx";
import { createAccountDatabase } from "./account-db.ts";
import { browserSync, copyFields, pendingShares, personalValues, retryShare, shareToGroup, shareable, tally, type PendingCopy, type ShareOutcome } from "./share.ts";
import { st } from "./share-i18n.ts";
import { t, getLanguage } from "./i18n.ts";
import { groupUrl } from "./workspace-context.ts";
import { GeometryThumb, geometryText } from "./geometry-thumb.tsx";

export interface ShareGroup { id: string; name: string; icon: GroupIcon; generation?: string }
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
  const [open, setOpen] = useState<string | null>(null);
  const [left, setLeft] = useState<Map<string, Set<ShareOptionalField>>>(new Map());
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
  // Copies of these items still waiting for this group from an earlier share (GC-PROD-01). One that may
  // already have reached the group is shown, and sent, exactly as it was then.
  // Until this group's waiting copies are known (null), Del kopi is off: what it would send is not known yet
  // (GC-PROD-04). Switching group looks again for that group.
  const [waitingFor, setWaitingFor] = useState<{ group: string; map: ReadonlyMap<string, PendingCopy> } | null>(null);
  const waiting: ReadonlyMap<string, PendingCopy> = waitingFor?.group === groupId ? waitingFor.map : new Map();
  const known = !groupId || waitingFor?.group === groupId;
  const [changedNotice, setChangedNotice] = useState(false);
  const listKey = list.map(i => i.id).join();
  useEffect(() => {
    let live = true;
    if (!groupId) return;
    const db = createAccountDatabase(accountId);
    pendingShares(db, groupId, list.map(i => i.id)).then(map => { if (live) setWaitingFor({ group: groupId, map }); },
      () => { if (live) setWaitingFor({ group: groupId, map: new Map() }); }).finally(() => db.close());
    return () => { live = false; };
  }, [accountId, groupId, listKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // The preview is the copy itself: the same fields, with links only to items chosen together.
  const preview = useMemo(() => new Map(copyFields(picked, left).map((f, i) => {
    const id = picked[i]!.id, earlier = waiting.get(id);
    return [id, earlier?.sent ? earlier.fields : f] as const;
  })), [picked, left, waiting]);
  // Names for links in a copy: the personal item (new copy) or the earlier copy's own identity.
  const linkName = (ref: string) => {
    const x = picked.find(i => i.id === ref || waiting.get(i.id)?.copyId === ref);
    return x ? x.title || t.untitled(x.kind) : null;
  };

  function toggleField(id: string, field: ShareOptionalField, include: boolean) {
    setLeft(old => { const next = new Map(old), set = new Set(next.get(id) ?? []); if (include) set.delete(field); else set.add(field); next.set(id, set); return next; });
  }
  async function run(work: (db: ReturnType<typeof createAccountDatabase>) => Promise<ShareOutcome>, g: ShareGroup) {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    const db = createAccountDatabase(accountId);
    try {
      const result = await work(db);
      // What would be sent changed after the preview was shown: show it again, send nothing (GC-PROD-04).
      if (result.changed) { setWaitingFor({ group: g.id, map: result.changed }); setChangedNotice(true); return; }
      setChangedNotice(false);
      try { localStorage.setItem(LAST_GROUP, g.id); } catch { /* convenience only */ }
      setOutcome({ ...result, group: g });
    } finally { db.close(); lock.current = false; setBusy(false); }
  }
  const share = () => { if (group && picked.length && known) void run(db => shareToGroup(db, group, picked, browserSync(), left, waiting), group); };
  const retry = () => { if (outcome) void run(db => retryShare(db, outcome, browserSync()), outcome.group); };

  return <dialog ref={dialog} className="archive-dialog share-dialog" aria-labelledby="share-title" aria-busy={busy || undefined}
    onCancel={e => { e.preventDefault(); close(); }} {...backdrop}>
    <DialogHead id="share-title" title={w.shareWithGroup} onClose={close} isDisabled={busy}/>
    {outcome ? <ShareResult outcome={outcome} busy={busy} onRetry={retry} onClose={close}/> : <>
      <label className="gc-field share-group">{w.group}
        <select value={groupId} disabled={busy} onChange={e => { setGroupId(e.target.value); setChangedNotice(false); }}>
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
            const on = chosen.includes(item.id), expanded = open === item.id;
            const copy = preview.get(item.id), earlier = waiting.get(item.id)?.sent ? waiting.get(item.id) : undefined;
            const title = (on && earlier ? earlier.fields.title : item.title) || t.untitled(item.kind);
            const summary = (on ? copy?.note : item.note) || geometryText(item.geometry, getLanguage() === "en" ? "en" : "nb");
            const detailId = `share-detail-${item.id}`;
            return <div key={item.id} className={`share-item${expanded ? " is-open" : ""}`} data-share-item={item.id}>
              <div className="share-item-row">
                <label className="comm-check share-item-pick">
                  <input type="checkbox" checked={on} onChange={e => setChosen(e.target.checked ? [...chosen, item.id] : chosen.filter(x => x !== item.id))}/>
                  <KindIcon kind={item.kind}/>
                  <span className="share-item-text"><span>{title}</span>
                    {on && earlier ? <span className="meta-line share-item-earlier">{w.earlierAttempt}</span>
                      : summary && <span className="meta-line share-item-summary">{summary}</span>}</span>
                </label>
                <Button className="share-item-expand" aria-expanded={expanded} aria-controls={expanded ? detailId : undefined}
                  aria-label={w.showDetails(title)} onPress={() => setOpen(expanded ? null : item.id)}>
                  <CommIcon name="chevron" size={18}/></Button>
              </div>
              {expanded && <ShareDetail id={detailId} item={item} copy={on ? copy ?? null : null} fixed={on && !!earlier} name={linkName}
                left={left.get(item.id) ?? new Set()} onToggle={(f, v) => toggleField(item.id, f, v)}/>}
            </div>;
          })}
        </div>
      </fieldset>}
      {changedNotice && <p className="gc-field-error share-changed" role="alert">{w.previewChanged}</p>}
      <p className="comm-audience" aria-live="polite"><CommIcon name="share" size={16}/>
        {picked.length && group ? w.willShare(picked.length, group.name) : w.noneChosen}</p>
      <div className="row-buttons share-actions">
        <Button isDisabled={busy} onPress={close}>{t.cancel}</Button>
        <Button className="primary" isDisabled={busy || !picked.length || !group || !known} aria-busy={busy || !known || undefined} onPress={share}>{busy ? w.sharing : w.shareCopy}</Button>
      </div>
    </>}
  </dialog>;
}

/**
 * Everything the copy of one item carries, read from the copy itself (GC-PROD-03), so what is shown is
 * what is sent. Optional values have a switch; a value left out stays visible, struck through. Values the
 * person never set (the defaults for this kind of element) are not listed. What stays behind is named once.
 */
function ShareDetail({ id, item, copy, fixed, name, left, onToggle }: {
  id: string; item: LocalItem; copy: ItemFields | null; fixed: boolean; name: (ref: string) => string | null;
  left: ReadonlySet<ShareOptionalField>; onToggle: (field: ShareOptionalField, include: boolean) => void;
}) {
  const w = st(), lang = getLanguage() === "en" ? "en" : "nb";
  const when = (iso: string) => new Date(iso).toLocaleString(lang === "en" ? "en-GB" : "nb-NO", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  // Shown values come from the copy; a value left out is shown from the personal item, struck through.
  const src: ItemFields = copy ?? item;
  const set = (v: unknown) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0);
  // An earlier copy that is sent again unchanged shows only its own values.
  const shown = <K extends keyof ItemFields>(k: K): ItemFields[K] | undefined => fixed ? copy?.[k] : (copy && set(copy[k]) ? copy[k] : item[k]);
  const has = (k: keyof ItemFields) => set(shown(k));
  const defaults = newItemFields(item.kind, null);
  const rows: { field?: ShareOptionalField; label: string; value: React.ReactNode }[] = [];
  const opt = (field: ShareOptionalField, label: string, has: boolean, value: React.ReactNode) => { if (has) rows.push({ field, label, value }); };
  const geometry = src.geometry;
  if (geometry) rows.push({ label: w.position, value: <span className="share-geo"><GeometryThumb shapes={[{ geometry, tone: "plain" }]} size={56}/>{geometryText(geometry, lang)}</span> });
  if (geometry && item.kind !== "task" && item.kind !== "note") {
    const swatch = t.swatches.find(([hex]) => hex.toLowerCase() === src.style.stroke.toLowerCase());
    rows.push({ label: t.colour, value: <span className="share-colour"><span className="share-swatch" style={{ background: src.style.stroke }} aria-hidden="true"/>{swatch?.[1] ?? src.style.stroke}</span> });
  }
  opt("locationLabel", t.placeName, has("locationLabel") && !!geometry, shown("locationLabel"));
  opt("note", t.note, has("note"), <span className="share-note">{shown("note")}</span>);
  if (item.kind === "task" || src.workStatus !== defaults.workStatus) rows.push({ label: w.status, value: t.workStatuses[src.workStatus] });
  opt("dueAt", t.deadline, item.kind === "task" && has("dueAt"), shown("dueAt") ? when(shown("dueAt")!) : null);
  opt("priority", t.priority, item.kind === "task" && has("priority"), shown("priority") ? t.priorities[shown("priority")!] : null);
  opt("waypointNames", w.stopNames, item.kind === "line" && has("waypointNames"), shown("waypointNames")?.map(n => n.name).join(", "));
  if (src.sourceType !== defaults.sourceType) rows.push({ label: t.sourceType, value: t.sources[src.sourceType] });
  if (src.verification !== "unverified") rows.push({ label: t.verification, value: t.verifications[src.verification] });
  if (src.observedAt) rows.push({ label: t.observedAtLocal, value: when(src.observedAt) });
  if (src.validUntil) rows.push({ label: t.validUntilLocal, value: when(src.validUntil) });
  const linked = copy?.relatedItemId ? name(copy.relatedItemId) : null;
  if (linked) rows.push({ label: t.relatedObject, value: linked });
  const before = (copy?.prerequisiteTaskIds ?? []).map(name).filter(Boolean);
  if (before.length) rows.push({ label: w.dependsOn, value: before.join(", ") });
  // Named once, at the bottom: personal values and links to items that are not shared with it.
  const stays = [...personalValues(item).map(k => w.fieldNames[k] ?? k),
    ...(item.relatedItemId && !linked ? [w.fieldNames.relatedItemId!] : []),
    ...((item.prerequisiteTaskIds?.length ?? 0) > before.length ? [w.fieldNames.prerequisiteTaskIds!] : [])];
  return <div id={id} className="share-detail">
    {fixed && <p className="meta-line share-earlier">{w.earlierAttemptDetail}</p>}
    <dl>{rows.map(r => <div key={r.label} className={`share-field${r.field && left.has(r.field) && !fixed ? " is-left" : ""}`}>
      <dt>{r.field && !fixed ? <label><input type="checkbox" checked={!left.has(r.field)} disabled={!copy}
        onChange={e => onToggle(r.field!, e.target.checked)}/>{r.label}</label> : r.label}</dt>
      <dd>{r.value}</dd>
    </div>)}</dl>
    {stays.length > 0 && <p className="meta-line share-kept">{w.notShared(stays.join(", "))}</p>}
  </div>;
}

/**
 * The result, one line per state that actually occurred (GC-PROD-05): shared, waiting (stored here, sent
 * when on line), not confirmed (sent, no answer: the group may have it) and not shared (refused), each with
 * the names and a count. Retry sends the same copies again.
 */
function ShareResult({ outcome, busy, onRetry, onClose }: { outcome: ShareOutcome & { group: ShareGroup }; busy: boolean; onRetry: () => void; onClose: () => void }) {
  const w = st(), n = tally(outcome), g = outcome.group;
  const of = (state: ShareOutcome["copies"][number]["state"]) => outcome.copies.filter(c => c.state === state);
  const queued = of("queued"), uncertain = of("uncertain"), refused = of("refused");
  const names = (xs: typeof refused) => xs.map(c => c.title || t.untitled(c.kind)).join(", ");
  const total = outcome.copies.length, again = queued.length + uncertain.length;
  const kept = outcome.copies.filter(c => c.kept && c.state !== "refused");
  const simple = kept.length ? null : n.shared === total ? w.shared(g.name) : n.queued === total ? w.queued(g.name) : null;
  const line = (icon: Parameters<typeof CommIcon>[0]["name"], tone: string | undefined, label: string, xs: typeof refused, state: string) =>
    xs.length > 0 && <div className="share-line" data-share-state={state}><CommIcon name={icon} size={20} className={tone}/>
      <div><strong>{label}</strong><span className="meta-line">{names(xs)}</span></div><span className="share-count" aria-hidden="true">{xs.length}</span></div>;
  return <div className="share-outcome">
    {simple ? <p role="status" className="share-line">{n.shared === total ? <CommIcon name="done" size={20} className="ok"/> : <CommIcon name="clock" size={20}/>}{simple}</p> :
      <div className="share-lines" role={refused.length ? "alert" : "status"}>
        {n.shared > 0 && <div className="share-line" data-share-state="shared"><CommIcon name="done" size={20} className="ok"/>
          <div><strong>{w.sharedCount(n.shared)}</strong></div><span className="share-count" aria-hidden="true">{n.shared}</span></div>}
        {line("clock", undefined, w.waitingCount(queued.length), queued, "queued")}
        {line("alert", "warn", w.notConfirmedCount(uncertain.length), uncertain, "uncertain")}
        {line("alert", "danger", w.notSharedCount(refused.length), refused, "refused")}
        {(kept.length > 0 || queued.length > 0) && <p className="meta-line share-notes">
          {[queued.length > 0 && w.sendsWhenOnline, kept.length > 0 && `${w.keptCount(kept.length)}: ${names(kept)}.`].filter(Boolean).join(" ")}</p>}
      </div>}
    <div className="row-buttons share-result-actions">
      {n.shared + again > 0 && <a className="button-link" href={groupUrl(location.href, g.id)}>
        <CommIcon name={groupIcon(g.icon)} size={18}/>{w.openGroupMap(g.name)}</a>}
      {!simple && again > 0 ? <Button className="primary share-retry" isDisabled={busy} aria-label={w.retryCount(again)} onPress={onRetry}>
        <CommIcon name="sync" size={18}/>{busy ? w.sharing : w.retryShort(again)}</Button>
        : <Button className="primary" isDisabled={busy} onPress={onClose}>{t.close}</Button>}
    </div>
  </div>;
}
