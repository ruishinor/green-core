// Account, groups and notifications in Settings (GC-ADR-005 amendment 1). Shown only when a Green Core
// server answers; private use without a server sees none of it. Groups are optional and separate:
// the personal workspace stays private, and each group shows only its own members.
import { useEffect, useState } from "react";
import { Button, Dialog, Modal, ModalOverlay } from "react-aria-components";
import type { GroupIcon } from "@gc/domain";
import * as api from "./comm-client.ts";
import { useAccount, accountState, reloadGroups, signOut } from "./comm-account.ts";
import { ct } from "./comm-i18n.ts";
import { CommIcon, groupIcon } from "./comm-icons.tsx";
import { SignIn } from "./CommPanel.tsx";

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
    {section("settings-account-title", w.account, <p className="settings-who"><CommIcon name="person"/><span>{acc.session.name}</span>
      <Button className="link-button" onPress={() => void signOut()}>{w.signOut}</Button></p>)}
    {section("settings-groups-title", w.groups, <Groups/>)}
    {acc.status?.enabled && section("settings-notices-title", w.notifications, <Notices push={acc.status.push}/>)}
  </>;
}

function Groups() {
  const w = ct();
  const acc = useAccount();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const answer = async (id: string, accept: boolean) => {
    setError(null);
    try { await api.answerInvitation(id, accept); await reloadGroups(); } catch { setError(w.groupFailed); }
  };
  return <div className="gc-stack settings-groups">
    {acc.invitations.length > 0 && <ul className="settings-list" aria-label={w.invitations}>
      {acc.invitations.map(i => <li key={i.id} className="settings-invite">
        <span className="settings-item"><CommIcon name={groupIcon(i.workspace.icon)}/><span><strong>{i.workspace.name}</strong><span className="meta-line">{w.invitedBy(i.from)}</span></span></span>
        <span className="settings-invite-actions"><Button className="primary" onPress={() => void answer(i.id, true)}>{w.accept}</Button>
          <Button onPress={() => void answer(i.id, false)}>{w.decline}</Button></span>
      </li>)}
    </ul>}
    <ul className="settings-list">
      <li><span className="settings-item"><CommIcon name="lock"/><span><strong>{w.personal}</strong><span className="meta-line">{w.onlyYou}</span></span></span></li>
      {acc.groups.map(g => <li key={g.id}><GroupRow g={g}/></li>)}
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

/** One group: tap to see members; owners invite and remove; members leave; owners delete. */
function GroupRow({ g }: { g: api.Group }) {
  const w = ct();
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<api.Member[] | null>(null);
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const manage = g.role === "owner" || g.role === "coordinator";
  const load = async () => {
    const epoch = accountState().epoch;
    try { const p = await api.groupPeople(g.id); if (epoch === accountState().epoch) setPeople(p.people); } catch { setNotice(w.groupFailed); }
  };
  useEffect(() => { if (open) void load(); }, [open, g.id]);
  const guard = async (f: () => Promise<void>, done?: string) => {
    setNotice(null);
    try { await f(); if (done) setNotice(done); } catch { setNotice(w.groupFailed); }
  };
  return <details className="settings-group" open={open} onToggle={e => setOpen(e.currentTarget.open)}>
    <summary><span className="settings-item"><CommIcon name={groupIcon(g.icon)}/><span><strong>{g.name}</strong><span className="meta-line">{w.members(g.members)}</span></span></span></summary>
    <div className="gc-stack settings-group-body">
      {people && <ul className="settings-members">{people.map(p => <li key={p.id}>
        <span>{p.name}{p.role === "owner" ? ` · ${w.owner}` : p.role === "coordinator" ? ` · ${w.coordinator}` : ""}</span>
        {g.role === "owner" && !p.me && p.role !== "owner" && <Button className="link-button" aria-label={w.removeMember(p.name)}
          onPress={() => void guard(async () => { await api.removeMember(g.id, p.id); await load(); await reloadGroups(); })}>{w.remove}</Button>}
      </li>)}</ul>}
      {manage && <form className="settings-invite-form" onSubmit={e => { e.preventDefault(); const to = email.trim(); if (!to) return;
        void guard(async () => { await api.invite(g.id, to); setEmail(""); }, w.invited(to)); }}>
        <label className="gc-field">{w.inviteEmail}<input type="email" required value={email} onChange={e => setEmail(e.target.value)}/></label>
        <Button type="submit">{w.invite}</Button>
      </form>}
      {notice && <p className="meta-line" role="status">{notice}</p>}
      {g.role === "owner"
        ? <Button className="danger" onPress={() => setConfirm(true)}>{w.deleteGroup}</Button>
        : <Button onPress={() => void guard(async () => { await api.leaveGroup(g.id); await reloadGroups(); })}>{w.leaveGroup}</Button>}
    </div>
    <ModalOverlay className="gc-modal-overlay" isDismissable isOpen={confirm} onOpenChange={setConfirm}><Modal className="gc-modal">
      <Dialog role="alertdialog" aria-labelledby={`delete-${g.id}`} className="gc-dialog">{({ close }) => <>
        <h2 id={`delete-${g.id}`}>{w.deleteGroupConfirm(g.name)}</h2>
        <div className="gc-cluster"><Button autoFocus className="primary" onPress={close}>{w.keep}</Button>
          <Button className="danger" onPress={() => { close(); void guard(async () => { await api.deleteGroup(g.id); await reloadGroups(); }); }}>{w.deleteGroup}</Button></div>
      </>}</Dialog>
    </Modal></ModalOverlay>
  </details>;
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
