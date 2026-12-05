// The map selector: which map this page shows (Mitt kart or one group's map), and on a group map
// whether changes have reached the group. Shown only to a signed-in person who is in a group, so
// personal use without an account looks exactly as before.
import { useEffect, useRef, useState } from "react";
import { liveQuery } from "dexie";
import { Button, Menu, MenuItem, MenuTrigger, Popover, Separator } from "react-aria-components";
import { CommIcon, groupIcon } from "./comm-icons.tsx";
import { useAccount } from "./comm-account.ts";
import { st } from "./share-i18n.ts";
import { t, getLanguage } from "./i18n.ts";
import { groupUrl, type GroupContext } from "./workspace-context.ts";
import type { AccountGreenCoreDB } from "./account-db.ts";
import type { GroupSyncState } from "./group-sync.ts";
import { RecoveryReviewPanel } from "./RecoveryReviewPanel.tsx";
import { readRecoveryReview, type RecoveryReview } from "./recovery-review.ts";
import { dismissRecovery, saveRecoveryChoice } from "./recovery-choice.ts";
import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";
import { flushShares } from "./share.ts";

const NOTICE = "gc-group-notice";
/** A short message for the next page (for example after leaving a group's map). */
export function leaveNotice(message: string) { try { sessionStorage.setItem(NOTICE, message); } catch { /* best effort */ } }
function takeNotice(): string | null {
  try { const v = sessionStorage.getItem(NOTICE); sessionStorage.removeItem(NOTICE); return v; } catch { return null; }
}

export function WorkspaceBar({ group, sync, db, canLeave, onReloadGroup, onLeave }: {
  group: GroupContext | null;
  sync?: GroupSyncState & { syncNow: () => void };
  db?: AccountGreenCoreDB;
  /** False while something unsaved would be lost by switching maps. */
  canLeave: () => boolean;
  onReloadGroup?: () => void;
  onLeave?: (why: "removed" | "account") => void;
}) {
  const w = st();
  const account = useAccount();
  const [notice] = useState(takeNotice);
  const [reviewOpen, setReviewOpen] = useState(false);
  const session = account.session;
  const groups = account.groups;
  const listed = group && session?.id === group.accountId ? groups.find(g => g.id === group.id) : undefined;

  // On a group map: follow account changes made elsewhere (sign-out, another account, removal, new role).
  useEffect(() => {
    if (!group || account.reachable !== true) return;
    if (!session || session.id !== group.accountId) { onLeave?.("account"); return; }
    if (!account.status?.enabled) return;
    if (!listed) { onLeave?.("removed"); return; }
    if (listed.role !== group.role || listed.name !== group.name) onReloadGroup?.();
  }, [group, account.reachable, session, listed, account.status?.enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  // On the personal map: copies shared while offline go out when the connection returns.
  useEffect(() => {
    if (group || !session || !account.status?.enabled || !groups.length) return;
    const ids = groups.map(g => g.id), id = session.id;
    const flush = () => { if (navigator.onLine) void flushShares(id, ids).catch(() => undefined); };
    flush();
    const timer = window.setInterval(flush, 30_000);
    addEventListener("online", flush);
    return () => { window.clearInterval(timer); removeEventListener("online", flush); };
  }, [group, session, account.status?.enabled, groups]);

  const signedInWithGroups = !!session && !!account.status?.enabled && groups.length > 0;
  if (!group && !signedInWithGroups) return notice ? <p className="workspace-bar workspace-notice" role="status">{notice}</p> : null;

  const go = (id: string | null) => {
    if ((group?.id ?? null) === id || !canLeave()) return;
    location.assign(groupUrl(location.href, id));
  };
  const choices = group && !groups.some(g => g.id === group.id) ? [{ id: group.id, name: group.name, icon: group.icon }, ...groups] : groups;
  const current = group ? { name: group.name, icon: groupIcon(group.icon) } : { name: w.myMap, icon: "lock" as const };
  return <div className={`workspace-bar ${group ? "is-group" : "is-personal"}`} data-workspace={group ? "group" : "personal"}>
    <MenuTrigger>
      <Button className="workspace-picker" aria-label={`${w.chooseMap}: ${current.name}`}>
        <CommIcon name={current.icon} size={18}/><span className="workspace-picker-name">{current.name}</span><CommIcon name="chevron" size={16} className="workspace-picker-chevron"/>
      </Button>
      <Popover placement="bottom start"><Menu aria-label={w.chooseMap} selectionMode="single" selectedKeys={[group?.id ?? "personal"]}
        onAction={key => go(key === "personal" ? null : String(key))}>
        <MenuItem id="personal" textValue={w.myMap}><CommIcon name="lock" size={18}/><span>{w.myMap}</span></MenuItem>
        <Separator/>
        {choices.map(g => <MenuItem key={g.id} id={g.id} textValue={g.name}><CommIcon name={groupIcon(g.icon)} size={18}/><span>{g.name}</span></MenuItem>)}
      </Menu></Popover>
    </MenuTrigger>
    {notice && <span className="workspace-notice" role="status">{notice}</span>}
    {group && sync && <span className="workspace-state">
      {!canEdit(group.role) && <span className="workspace-tag">{w.readOnly}</span>}
      {sync.review > 0 && <Button className="workspace-review" onPress={() => setReviewOpen(true)}>
        <CommIcon name="important" size={16}/>{w.needsChoice(sync.review)}</Button>}
      <SyncChip sync={sync}/>
    </span>}
    {group && db && reviewOpen && <ReviewDialog db={db} group={group} onClose={() => { setReviewOpen(false); sync?.syncNow(); }}/>}
  </div>;
}

const canEdit = (role: string) => role === "owner" || role === "coordinator" || role === "member";

function SyncChip({ sync }: { sync: GroupSyncState & { syncNow: () => void } }) {
  const w = st();
  const text = sync.phase === "offline" ? w.offline : sync.phase === "failed" ? w.syncFailed
    : sync.pending > 0 ? w.notSent(sync.pending) : sync.phase === "ok" ? w.upToDate : w.loadingGroup;
  const quiet = sync.phase === "ok" && sync.pending === 0;
  return <Button className={`workspace-sync ${quiet ? "is-quiet" : "has-status"}`} data-sync={sync.phase} data-pending={sync.pending}
    aria-label={`${text}. ${t.retry}`} onPress={sync.syncNow}>
    <CommIcon name="sync" size={16}/><span role="status" aria-live="polite">{text}</span>
  </Button>;
}

function ReviewDialog({ db, group, onClose }: { db: AccountGreenCoreDB; group: GroupContext; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reviews, setReviews] = useState<RecoveryReview[]>([]);
  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    const sub = liveQuery(() => readRecoveryReview(db, group.id)).subscribe({ next: setReviews, error: () => setReviews([]) });
    return () => sub.unsubscribe();
  }, [db, group.id]);
  const backdrop = useBackdropClose(onClose);
  // Entries that needed a choice while this window was open stay listed, so the answer shows.
  const shown = useRef(new Set<string>());
  for (const r of reviews) if (!r.choice) shown.current.add(r.entry.opId);
  const open = reviews.filter(r => shown.current.has(r.entry.opId));
  return <dialog ref={dialog} className="archive-dialog review-dialog" aria-labelledby="review-title" onCancel={e => { e.preventDefault(); onClose(); }} {...backdrop}>
    <DialogHead id="review-title" title={st().changesToReview} onClose={onClose}/>
    <RecoveryReviewPanel workspaceId={group.id} reviews={open} language={getLanguage() === "en" ? "en" : "nb"} headingLevel={null}
      onChoice={canEdit(group.role) ? (opId, choice) => saveRecoveryChoice(db, group.accountId, group.id, opId, choice) : undefined}
      onDismiss={async opId => { await dismissRecovery(db, group.accountId, group.id, opId); }}/>
  </dialog>;
}
