// Account, groups and notifications in Settings (GC-ADR-005 amendment 1). Shown only when a Green Core
// server answers; private use without a server sees none of it. Groups are optional and separate:
// the personal workspace stays private, and each group shows only its own members.
import { createAccountDatabase } from "./account-db.ts";
import { useEffect, useRef, useState } from "react";
import { Button, Dialog, Modal, ModalOverlay } from "react-aria-components";
import type { GroupIcon } from "@gc/domain";
import * as api from "./comm-client.ts";
import { useAccount, accountState, accountDeleted, reloadGroups, signOut, openCommAt } from "./comm-account.ts";
import { announce } from "./ui/announce.tsx";
import { t } from "./i18n.ts";
import { ct } from "./comm-i18n.ts";
import { CommIcon, groupIcon } from "./comm-icons.tsx";
import { SignIn } from "./CommPanel.tsx";

/** Opens one group's page in Settings → Grupper (from the account deletion steps). */
const OPEN_GROUP_EVENT = "gc-settings-open-group";
const openGroupPage = (id: string) => window.dispatchEvent(new CustomEvent(OPEN_GROUP_EVENT, { detail: id }));

export function AccountSettings() {
  const w = ct();
  const acc = useAccount();
  // Opening Settings looks again for invitations and groups.
  useEffect(() => { if (acc.session) void reloadGroups().catch(() => undefined); }, [acc.session?.id]);
  if (!api.COMM_ENABLED || acc.reachable !== true) return null;
  const section = (id: string, title: string, body: React.ReactNode) =>
    <section className="gc-section settings-account" aria-labelledby={id}><div className="section-head"><h3 id={id}>{title}</h3></div>{body}</section>;
  if (!acc.session) return section("settings-account-title", w.account, <SignIn onDone={() => undefined}/>);
  return <>
    {section("settings-account-title", w.account, <>
      <p className="settings-who"><CommIcon name="person"/><span>{acc.session.name}</span>
        <Button className="link-button" onPress={() => void signOut()}>{w.signOut}</Button></p>
      <DeleteAccount accountId={acc.session.id}/></>)}
    {section("settings-groups-title", w.groups, <Groups/>)}
    {acc.status?.enabled && section("settings-notices-title", w.notifications, <Notices push={acc.status.push}/>)}
  </>;
}

function Groups() {
  const w = ct();
  const acc = useAccount();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  // When the focused control goes away (an answered invitation, a group left or deleted), focus moves to
  // the closest useful control instead of the page or the panel's × (where the popover's own focus
  // handling may put it first), so the keyboard and screen readers keep their place.
  const root = useRef<HTMLDivElement>(null);
  const [refocus, setRefocus] = useState<{ to: string } | null>(null);
  useEffect(() => {
    if (!refocus || !root.current) return;
    setRefocus(null);
    const el = (refocus.to && root.current.querySelector<HTMLElement>(refocus.to))
      || root.current.querySelector<HTMLElement>(".settings-invite button, .settings-group-row, .settings-create");
    el?.focus();
    // A focus change already queued for the next frame (the panel's own focus handling) can still land on
    // the page; check once more then.
    requestAnimationFrame(() => { if (el?.isConnected && document.activeElement === document.body) el.focus(); });
  }, [refocus]);
  const answer = async (inv: api.Invitation, accept: boolean) => {
    setError(null);
    try {
      await api.answerInvitation(inv.id, accept);
      await reloadGroups();
      setRefocus({ to: accept ? `[data-group-row="${inv.workspace.id}"]` : "" });
    } catch { setError(w.groupFailed); }
  };
  const answerOffer = async (o: api.OwnershipOffer, accept: boolean) => {
    setError(null);
    try {
      const r = await api.answerOwnership(o, accept);
      await reloadGroups();
      if (r === "gone") setError(w.offerGone);
      else if (accept) announce(w.nowOwner(o.workspace.name));
      setRefocus({ to: `[data-group-row="${o.workspace.id}"]` });
    } catch { setError(w.groupFailed); }
  };
  const offers = acc.offers.filter(o => !o.mine);
  useEffect(() => {
    const open = (e: Event) => setOpenId((e as CustomEvent<string>).detail);
    window.addEventListener(OPEN_GROUP_EVENT, open);
    return () => window.removeEventListener(OPEN_GROUP_EVENT, open);
  }, []);
  // One group at a time: pressing a group opens its own page here; Tilbake returns to the list (N-2).
  const opened = acc.groups.find(g => g.id === openId) ?? null;
  useEffect(() => { if (openId && !opened) { setOpenId(null); setRefocus({ to: "" }); } }, [openId, opened]);
  const close = () => {
    const id = openId; setOpenId(null);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-group-row="${id}"]`)?.focus());
  };
  if (opened) return <GroupPage g={opened} onBack={close}/>;
  return <div className="gc-stack settings-groups" ref={root}>
    {(acc.invitations.length > 0 || offers.length > 0) && <ul className="settings-list" aria-label={w.invitations}>
      {acc.invitations.map(i => <li key={i.id} className="settings-invite">
        <span className="settings-item"><CommIcon name={groupIcon(i.workspace.icon)}/><span><strong>{i.workspace.name}</strong><span className="meta-line">{w.invitedBy(i.from)}</span></span></span>
        <span className="settings-invite-actions"><Button className="primary" onPress={() => void answer(i, true)}>{w.accept}</Button>
          <Button onPress={() => void answer(i, false)}>{w.decline}</Button></span>
      </li>)}
      {offers.map(o => <li key={"offer-" + o.workspace.id} className="settings-invite" data-ownership-offer={o.workspace.id}>
        <span className="settings-item"><CommIcon name={groupIcon(o.workspace.icon)}/><span><strong>{o.workspace.name}</strong><span className="meta-line">{w.offerFrom(o.from)}</span></span></span>
        <span className="settings-invite-actions"><Button className="primary" onPress={() => void answerOffer(o, true)}>{w.accept}</Button>
          <Button onPress={() => void answerOffer(o, false)}>{w.decline}</Button></span>
      </li>)}
    </ul>}
    <ul className="settings-list">
      <li><span className="settings-item"><CommIcon name="lock"/><span><strong>{w.personal}</strong><span className="meta-line">{w.onlyYou}</span></span></span></li>
      {acc.groups.map(g => <li key={g.id}>
        <Button className="settings-item settings-group-row" data-group-row={g.id} onPress={() => setOpenId(g.id)}>
          <CommIcon name={groupIcon(g.icon)}/><span><strong>{g.name}</strong><span className="meta-line">{w.members(g.members)}{g.role === "owner" ? ` · ${w.owner}` : ""}</span></span>
          <CommIcon name="chevron" size={16} className="settings-chevron"/>
        </Button>
      </li>)}
    </ul>
    {error && <p className="gc-field-error" role="alert">{error}</p>}
    {creating ? <CreateGroup onDone={() => setCreating(false)}/>
      : <Button className="settings-create" onPress={() => setCreating(true)}><CommIcon name="plus"/>{w.createGroup}</Button>}
  </div>;
}

function CreateGroup({ onDone }: { onDone: () => void }) {
  const w = ct();
  const [name, setName] = useState(""), [icon, setIcon] = useState<GroupIcon>("people");
  const [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  return <form className="gc-stack settings-create-form" onSubmit={async e => {
    e.preventDefault(); if (!name.trim()) return;
    setBusy(true); setError(null);
    try { await api.createGroup(name.trim(), icon); await reloadGroups(); onDone(); } catch { setError(w.groupFailed); } finally { setBusy(false); }
  }}>
    <label className="gc-field">{w.groupName}<input required maxLength={120} value={name} onChange={e => setName(e.target.value)} autoFocus/></label>
    <fieldset className="settings-icons"><legend>{w.groupIconLabel}</legend>
      {(["people", "home", "shield"] as const).map(i => <label key={i} className="settings-icon-choice">
        <input type="radio" name="gc-group-icon" checked={icon === i} onChange={() => setIcon(i)}/><CommIcon name={groupIcon(i)}/>{w.icons[i]}</label>)}
    </fieldset>
    {error && <p className="gc-field-error" role="alert">{error}</p>}
    <div className="comm-pair"><Button type="submit" className="primary comm-wide" isDisabled={busy}>{w.create}</Button><Button onPress={onDone}>{w.cancel}</Button></div>
  </form>;
}

/** One group's own page: members, invite (owners and coordinators), remove (owner), leave or delete. */
function GroupPage({ g, onBack }: { g: api.Group; onBack: () => void }) {
  const w = ct();
  const [people, setPeople] = useState<api.Member[] | null>(null);
  const [inviting, setInviting] = useState(false);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [leaving, setLeaving] = useState(0);
  const unsentIn = async (ws: string) => {
    const id = accountState().session?.id;
    if (!id) return 0;
    const db = createAccountDatabase(id);
    try { return await db.outbox.where("workspaceId").equals(ws).count(); } catch { return 0; } finally { db.close(); }
  };
  const manage = g.role === "owner" || g.role === "coordinator";
  const acc = useAccount();
  const offer = acc.offers.find(o => o.mine && o.workspace.id === g.id) ?? null;
  const [offering, setOffering] = useState<api.Member | null>(null);
  const load = async () => {
    const epoch = accountState().epoch;
    try { const p = await api.groupPeople(g.id); if (epoch === accountState().epoch) setPeople(p.people); } catch { setNotice(w.groupFailed); }
  };
  useEffect(() => { void load(); }, [g.id]);
  const guard = async (f: () => Promise<void>, done?: string) => {
    setNotice(null);
    try { await f(); if (done) setNotice(done); } catch { setNotice(w.groupFailed); }
  };
  return <div className="gc-stack settings-group-page">
    <div className="settings-group-head">
      <Button className="ghost settings-back" aria-label={w.back} autoFocus onPress={onBack}><CommIcon name="chevron" size={18} className="settings-back-icon"/></Button>
      <CommIcon name={groupIcon(g.icon)}/><h4>{g.name}</h4>
    </div>
    {people && <ul className="settings-members" aria-label={w.members(people.length)}
      style={{ "--member-name": `${Math.min(24, Math.max(...people.map(p => p.name.length))) * 0.6 + 0.5}em` } as React.CSSProperties}>{people.map(p => {
      // Only the owner changes roles (A31); the server checks it again and refuses anyone else.
      const editable = g.role === "owner" && !p.me && p.role !== "owner";
      // Name, role and actions sit together; when they don't fit, the role and actions move to the next
      // line, never the name.
      return <li key={p.id}>
        <span className="settings-member-name">{p.name}</span>
        {editable ? <span className="settings-member-actions">
          <select className="settings-role" aria-label={w.roleFor(p.name)} value={p.role} onChange={e => {
            const role = e.target.value as "coordinator" | "member" | "viewer" | "owner";
            // Ownership is offered, not changed: the coordinator accepts first (A34).
            if (role === "owner") { setOffering(p); return; }
            void guard(async () => { try { await api.changeRole(g.id, p.id, role); } finally { await load(); } }, w.roleChanged(p.name, w.roles[role] ?? role));
          }}>{(["coordinator", "member", "viewer"] as const).map(r => <option key={r} value={r}>{w.roles[r]}</option>)}
            {p.role === "coordinator" && <option value="owner">{w.makeOwner}</option>}</select>
          <Button className="link-button" aria-label={w.removeMember(p.name)}
            onPress={() => void guard(async () => { await api.removeMember(g.id, p.id); await load(); await reloadGroups(); })}>{w.remove}</Button>
        </span>
        : (p.role === "owner" || p.role === "coordinator") && <span className="meta-line">{w.roles[p.role]}</span>}
      </li>;
    })}</ul>}
    {offer && <p className="settings-offer"><span className="meta-line">{w.offerWaiting(offer.to.name)}</span>
      <Button className="link-button" onPress={() => void guard(async () => { const r = await api.withdrawOwnership(offer); await reloadGroups(); if (r === "gone") setNotice(w.offerGone); })}>{w.withdraw}</Button></p>}
    {manage && (inviting
      ? <form className="settings-invite-form" onSubmit={e => { e.preventDefault(); const to = email.trim(); if (!to) return;
          void guard(async () => { await api.invite(g.id, to); setEmail(""); setInviting(false); }, w.invited(to)); }}>
          <label className="gc-field">{w.inviteEmail}<input type="email" inputMode="email" autoComplete="off" required autoFocus value={email} onChange={e => setEmail(e.target.value)}/></label>
          <div className="comm-pair"><Button type="submit" className="primary comm-wide">{w.invite}</Button><Button onPress={() => setInviting(false)}>{w.cancel}</Button></div>
        </form>
      : <Button className="settings-create" onPress={() => { setNotice(null); setInviting(true); }}><CommIcon name="plus"/>{w.invite}</Button>)}
    {notice && <p className="meta-line" role="status">{notice}</p>}
    {g.role === "owner"
      ? <Button className="danger settings-leave" onPress={() => setConfirm(true)}>{w.deleteGroup}</Button>
      : <Button className="settings-leave" onPress={() => void (async () => {
          // Changes on the group's map that never reached the group are lost when leaving: ask first.
          const n = await unsentIn(g.id);
          if (n) setLeaving(n); else void guard(async () => { await api.leaveGroup(g.id); await reloadGroups(); });
        })()}>{w.leaveGroup}</Button>}
    <ModalOverlay className="gc-modal-overlay over-panel" isDismissable isOpen={leaving > 0} onOpenChange={open => { if (!open) setLeaving(0); }}><Modal className="gc-modal">
      <Dialog role="alertdialog" aria-labelledby={`leave-${g.id}`} aria-describedby={`leave-effects-${g.id}`} className="gc-dialog gc-confirm">{({ close }) => <>
        <h2 id={`leave-${g.id}`}>{w.leaveTitle(g.name)}</h2>
        <p id={`leave-effects-${g.id}`}>{w.leaveUnsent(leaving)}</p>
        <div className="gc-cluster"><Button autoFocus className="primary" onPress={close}>{w.keep}</Button>
          <Button className="danger" onPress={() => { close(); void guard(async () => { await api.leaveGroup(g.id); await reloadGroups(); }); }}>{w.leaveGroup}</Button></div>
      </>}</Dialog>
    </Modal></ModalOverlay>
    <ModalOverlay className="gc-modal-overlay over-panel" isDismissable isOpen={!!offering} onOpenChange={open => { if (!open) setOffering(null); }}><Modal className="gc-modal">
      <Dialog role="alertdialog" aria-labelledby={`offer-${g.id}`} aria-describedby={`offer-effects-${g.id}`} className="gc-dialog gc-confirm">{({ close }) => <>
        <h2 id={`offer-${g.id}`}>{offering && w.offerTitle(g.name, offering.name)}</h2>
        <div id={`offer-effects-${g.id}`} className="gc-confirm-lines">{offering && w.offerEffects(offering.name).map(l => <p key={l}>{l}</p>)}</div>
        <div className="gc-cluster"><Button autoFocus onPress={close}>{w.cancel}</Button>
          <Button className="primary" onPress={() => { const to = offering; close(); if (to) void guard(async () => { await api.offerOwnership(g.id, to.id); await reloadGroups(); }); }}>{w.offerConfirm}</Button></div>
      </>}</Dialog>
    </Modal></ModalOverlay>
    <ModalOverlay className="gc-modal-overlay over-panel" isDismissable isOpen={confirm} onOpenChange={setConfirm}><Modal className="gc-modal">
      <Dialog role="alertdialog" aria-labelledby={`delete-${g.id}`} aria-describedby={`delete-effects-${g.id}`} className="gc-dialog gc-confirm">{({ close }) => <>
        <h2 id={`delete-${g.id}`}>{w.deleteGroupTitle(g.name)}</h2>
        <p id={`delete-effects-${g.id}`}>{w.deleteGroupEffects}</p>
        <div className="gc-cluster"><Button autoFocus className="primary" onPress={close}>{w.keep}</Button>
          <Button className="danger" onPress={() => { close(); void guard(async () => { await api.deleteGroup(g.id); await reloadGroups(); }); }}>{w.deleteGroup}</Button></div>
      </>}</Dialog>
    </Modal></ModalOverlay>
  </div>;
}

type Category = "help" | "helping" | "check" | "plan";
const categoryOf = (a: api.Arrangement): Category => a.role === "helper" ? "helping" : a.kind;
const categoryIcon: Record<Category, "help" | "check" | "plan"> = { help: "help", helping: "help", check: "check", plan: "plan" };

/** Deleting the account (GC-ADR-005 A30, A33): what is in the way first, then the password. Active help and
 * check-ins are listed by group; each opens in Meldinger to be ended there, or the person ends them all
 * together with the account. Nothing is cleared on this device until the server has deleted the account;
 * the personal map is never touched. */
function DeleteAccount({ accountId }: { accountId: string }) {
  const w = ct();
  const [open, setOpen] = useState(false);
  const [blockers, setBlockers] = useState<api.DeletionBlockers | null>(null);
  const [unsent, setUnsent] = useState(0);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  // The person chose to end their open arrangements together with the account.
  const [endAll, setEndAll] = useState(false);
  // The arrangements changed after they were shown: the new list is shown, and ending them needs a new yes.
  const [changed, setChanged] = useState(false);
  const start = async () => {
    setError(null); setPassword(""); setBlockers(null); setEndAll(false); setChanged(false); setMore(false); setOpen(true);
    const db = createAccountDatabase(accountId);
    try { setUnsent(await db.outbox.count()); } catch { setUnsent(0); } finally { db.close(); }
    try { setBlockers(await api.deletionBlockers()); } catch { setError(w.groupFailed); }
  };
  const owned = blockers?.ownedGroups ?? [];
  const arrangements = blockers?.arrangements ?? [];
  const blocked = owned.length > 0 || (arrangements.length > 0 && !endAll);
  // One row per group and kind, as the person would look for them in Meldinger.
  const rows: { key: string; ws: string; group: string; category: Category; records: string[] }[] = [];
  for (const a of arrangements) {
    const category = categoryOf(a), key = `${a.workspaceId}:${category}`;
    const row = rows.find(r => r.key === key);
    if (row) row.records.push(a.recordId); else rows.push({ key, ws: a.workspaceId, group: a.group, category, records: [a.recordId] });
  }
  const submit = async () => {
    if (busy || !password || !blockers) return;
    setBusy(true); setError(null);
    try {
      // Ending arrangements names the list that was shown (GC-PROD-09).
      const r = await api.deleteAccount(password, endAll ? blockers.reviewed : undefined);
      if (r === "password") setError(w.wrongPassword);
      else if (r !== "deleted") { setBlockers(r); setEndAll(false); setChanged(r.result === "changed"); }
      else { setOpen(false); await accountDeleted(accountId); announce(w.accountDeleted); }
    } catch { setError(w.groupFailed); }
    finally { setBusy(false); }
  };
  const cancel = (focus = false) => <Button autoFocus={focus} isDisabled={busy} onPress={() => setOpen(false)}>{w.cancel}</Button>;
  // Inline in Settings (like the invitation form), so the confirmation never sits behind the Settings panel.
  if (!open) return <Button className="link-button settings-delete-account" onPress={() => void start()}>{w.deleteAccount}</Button>;
  return <section role="alertdialog" aria-labelledby="delete-account-title" aria-describedby={blocked ? undefined : "delete-account-effects"} className="gc-stack gc-confirm settings-delete-dialog">
    <h4 id="delete-account-title">{w.deleteAccountTitle}</h4>
    {changed && <p role="alert">{w.arrangementsChanged}</p>}
    {(owned.length > 0 || rows.length > 0) && <ul className="settings-list settings-delete-blockers">
      {owned.map(g => <li key={g.id}><Button className="settings-item settings-group-row" onPress={() => { setOpen(false); openGroupPage(g.id); }}>
        <CommIcon name="people"/><span><strong>{w.ownsGroup(g.name)}</strong></span><CommIcon name="chevron" size={16} className="settings-chevron"/>
      </Button></li>)}
      {rows.map(r => <li key={r.key}><Button className="settings-item settings-group-row" data-arrangement={r.category}
        onPress={() => openCommAt(r.ws, r.records.length === 1 ? r.records[0] : undefined)}>
        <CommIcon name={categoryIcon[r.category]} className={r.category === "help" ? "urgent" : undefined}/>
        <span><strong>{w.arrangement[r.category](r.records.length)}</strong><span className="meta-line">{r.group}</span></span>
        <CommIcon name="chevron" size={16} className="settings-chevron"/>
      </Button></li>)}
    </ul>}
    {owned.length > 0 && <p role="alert">{w.deleteBlockedOwner}</p>}
    {owned.length === 0 && rows.length > 0 && !endAll && <div role="alert" className="gc-confirm-lines settings-delete-hint"><p>{w.deleteEndFirst}</p>
      <p><Button className="link-button" onPress={() => { setError(null); setChanged(false); setEndAll(true); }}>{w.endAllInstead}</Button></p></div>}
    {endAll && <div role="alert" className="gc-confirm-lines">{w.endAllEffects(arrangements.some(a => a.role === "helper")).map(l => <p key={l}>{l}</p>)}</div>}
    {!blocked && <div id="delete-account-effects" className="gc-confirm-lines">
      {w.deleteAccountEffects.map(l => <p key={l}>{l}</p>)}
      <p><Button className="link-button" aria-expanded={more} onPress={() => setMore(m => !m)}>{w.notErasedToggle}</Button></p>
      {more && <p className="meta-line">{w.deleteAccountNotErased}</p>}
    </div>}
    {!blocked && unsent > 0 && <p className="gc-field-error">{w.deleteUnsent(unsent)}</p>}
    {!blocked && <form onSubmit={e => { e.preventDefault(); void submit(); }} className="gc-stack">
      <label className="gc-field">{w.password}<input type="password" autoComplete="current-password" required autoFocus value={password}
        aria-invalid={error === w.wrongPassword || undefined} onChange={e => setPassword(e.target.value)}/></label>
      {error && <p className="gc-field-error" role="alert">{error}</p>}
      <div className="gc-cluster">{cancel()}
        <Button type="submit" className="danger" isDisabled={busy || !password || !blockers} aria-busy={busy || undefined}>{endAll ? w.endAndDelete : w.deleteAccount}</Button></div>
    </form>}
    {blocked && error && <p className="gc-field-error" role="alert">{error}</p>}
    {blocked && <div className="gc-cluster">{cancel(rows.length === 0)}
      {rows.length > 0 && <Button autoFocus className="primary" onPress={() => openCommAt(rows[0].ws)}>{w.seeArrangements}</Button>}</div>}
  </section>;
}

function Notices({ push }: { push: boolean }) {
  const w = ct();
  const [key, setKey] = useState<string | null>(null), [on, setOn] = useState(false), [failed, setFailed] = useState(false);
  const [sound, setSound] = useState(() => window.localStorage.getItem("gc-comm-sound-v1") !== "0");
  const blocked = typeof Notification !== "undefined" && Notification.permission === "denied";
  const supported = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window;
  useEffect(() => {
    if (!push) return;
    void api.pushKey().then(setKey); void api.pushActive().then(setOn);
  }, [push]);
  return <div className="gc-stack">
    {push && key && supported && !blocked && <label className="comm-check"><input type="checkbox" checked={on} onChange={async e => {
      setFailed(false);
      if (e.target.checked) { const ok = await api.enablePush(key).catch(() => false); setOn(ok); setFailed(!ok); }
      else { await api.disablePush(); setOn(false); }
    }}/>{w.device}</label>}
    {blocked && <p className="meta-line">{w.notificationsBlocked}</p>}
    {push && !supported && <p className="meta-line">{w.noPush}</p>}
    {failed && <p className="gc-field-error" role="alert">{w.deviceFailed}</p>}
    <label className="comm-check"><input type="checkbox" checked={sound} onChange={e => { setSound(e.target.checked); window.localStorage.setItem("gc-comm-sound-v1", e.target.checked ? "1" : "0"); }}/>{w.sound}</label>
  </div>;
}
