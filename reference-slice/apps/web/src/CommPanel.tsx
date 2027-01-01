// Messages, help requests and check-ins in one panel, opened from the envelope next to Settings
// (GC-ADR-005). Compact overview, expanded interaction when needed: what needs the person comes first
// (help to answer and a due check-in open at once), then the four actions, then short rows that open.
// The panel keeps its state while closed, so a draft survives closing it. Every answer from the server is
// checked against the account and group it was asked for; a late answer for another scope is dropped.
import { ActionButton } from "./ui/ActionButton.tsx";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Button, Dialog, DialogTrigger, Menu, MenuItem, MenuTrigger, Modal, ModalOverlay, Popover } from "react-aria-components";
import {
  allowedAnswers, zonedInstants, zonedLabel, LIMITS,
  type Answer, type CheckPrompt, type CommCommand, type DirectoryResponse, type InboxResponse, type PlanPrompt, type RecordView,
} from "@gc/domain";
import * as api from "./comm-client.ts";
import { useAccount, startAccountPolling, refreshAttention, levelOf, signIn as accountSignIn, OPEN_COMM_EVENT, type Level } from "./comm-account.ts";
import { ct } from "./comm-i18n.ts";
import { CommIcon, groupIcon, type CommIconName } from "./comm-icons.tsx";
import { getLanguage, t } from "./i18n.ts";
import { CloseButton } from "./ui/CloseButton.tsx";
import { announce } from "./ui/announce.tsx";

type Point = { type: "Point"; coordinates: [number, number] };
export interface CommContext { label: string; location: Point | null }
type Mode = null | "message" | "check" | "plan" | "help";
interface HelpSeed { to: string[]; context: CommContext | null }
type Act = (body: Record<string, unknown> & { action: CommCommand["action"] }, ok?: string) => Promise<boolean>;

const store = () => window.localStorage;

/**
 * Unsent drafts, in memory only (never written to the device), per account, group and form. Closing the
 * panel keeps a draft; × in a form with changes asks before discarding it (UI contract N-5).
 */
interface Draft { to: string[]; text: string; important: boolean; prompt: CheckPrompt; subject: string; planPrompt: PlanPrompt; when: string; grace: number; notify: boolean }
const drafts = new Map<string, Draft>();

export function CommPanel({ isOpen, onOpenChange, triggerRef, disabled, request, onShowOnMap, onOpenGroups }: {
  isOpen: boolean; onOpenChange: (open: boolean) => void; triggerRef?: RefObject<HTMLButtonElement | null>; disabled?: boolean;
  /** Opening from a record (task, route, place): which form, and the context it offers to attach. */
  request?: { mode: Exclude<Mode, null>; context: CommContext | null; nonce: number } | null;
  onShowOnMap: (point: Point) => void;
  /** Opens Settings at Grupper (create, join, leave). */
  onOpenGroups: () => void;
}) {
  const w = ct();
  const acc = useAccount();
  const session = acc.session;
  const [ws, setWs] = useState<string | null>(null);
  const [dir, setDir] = useState<DirectoryResponse | null>(null);
  const [box, setBox] = useState<InboxResponse | null>(null);
  const [older, setOlder] = useState<RecordView[]>([]);
  const [more, setMore] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [stale, setStale] = useState(false);
  const [lost, setLost] = useState(false);
  const [mode, setMode] = useState<Mode>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [seed, setSeed] = useState<HelpSeed | null>(null);
  const [context, setContext] = useState<CommContext | null>(null);
  const [pending, setPending] = useState<api.Pending[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => startAccountPolling(), []);
  useEffect(() => () => drafts.clear(), [session?.id]);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const draftKey = session && ws && mode ? `${session.id}:${ws}:${mode}` : null;

  // The scope every request belongs to. Answers for an older scope are dropped (account, epoch, group).
  const scopeKey = session && ws ? `${acc.epoch}:${session.id}:${ws}` : null;
  const current = useRef<string | null>(null);
  current.current = scopeKey;
  const still = (key: string | null) => key !== null && current.current === key;

  const reset = useCallback(() => {
    setBox(null); setOlder([]); setMore(null); setDir(null); setPending([]); setMode(null); setOpenId(null); setNotice(null);
  }, []);

  // Choose the group: the remembered one, else the first. A group the account left disappears from the list.
  useEffect(() => {
    if (!session) { setWs(null); reset(); return; }
    const saved = store().getItem("gc-comm-group-v1:" + session.id);
    const pick = acc.groups.find(g => g.id === ws)?.id ?? acc.groups.find(g => g.id === saved)?.id ?? acc.groups[0]?.id ?? null;
    if (pick !== ws) { reset(); setWs(pick); }
  }, [session?.id, acc.epoch, acc.groups]);
  const chooseGroup = (id: string) => {
    if (id === ws || !session) return;
    reset(); setWs(id); store().setItem("gc-comm-group-v1:" + session.id, id);
  };
  // Settings asks to show one group (and one of its records): a help request or check-in to end first.
  const showAt = useRef<(group: string, record?: string) => void>(() => undefined);
  showAt.current = (group, record) => {
    if (!session || !acc.groups.some(g => g.id === group)) return;
    if (group !== ws) chooseGroup(group); else { setMode(null); setNotice(null); }
    setOpenId(record ?? null);
  };
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<{ group: string; record?: string }>).detail; showAt.current(d.group, d.record); };
    window.addEventListener(OPEN_COMM_EVENT, on);
    return () => window.removeEventListener(OPEN_COMM_EVENT, on);
  }, []);

  const refresh = useCallback(async () => {
    const key = scopeKey;
    if (!key || !ws || !session) return;
    try {
      const [d, b] = await Promise.all([api.people(ws), api.inbox(ws)]);
      if (!still(key)) return;
      setDir(d); setBox(b); setUpdatedAt(Date.now()); setStale(false); setLost(false);
      setPending(api.pendingFor(store(), session.id, ws));
    } catch (e) {
      if (!still(key)) return;
      if (e instanceof api.HttpError && (e.status === 404 || e.status === 403)) { reset(); setLost(true); return; }
      setStale(true);
    }
  }, [scopeKey]);
  useEffect(() => {
    if (!scopeKey) return;
    void refresh();
    const tick = () => { if (document.visibilityState === "visible") void refresh(); };
    const id = window.setInterval(tick, 15_000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("online", tick);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", tick); window.removeEventListener("online", tick); };
  }, [refresh, scopeKey]);
  // Reopening shows the overview again; an unfinished form stays.
  useEffect(() => { if (isOpen) void refresh(); else setOpenId(null); }, [isOpen]);

  // Opened from a notification or the envelope: go where the most important thing waits — help anywhere,
  // otherwise the first group with something, unless this group has something of the same kind.
  useEffect(() => {
    if (!isOpen || !acc.attention || mode) return;
    const rank = (l: Level) => l === "help" ? 3 : l === "action" ? 2 : l === "unread" ? 1 : 0;
    const here = rank(levelOf(acc.attention.groups.find(g => g.id === ws) ?? { help: 0, total: 0, unread: 0 }));
    const best = [...acc.attention.groups].sort((a, b) => rank(levelOf(b)) - rank(levelOf(a)))[0];
    if (best && rank(levelOf(best)) > here) chooseGroup(best.id);
  }, [isOpen]);

  // Contextual entry: open the requested form with its context.
  useEffect(() => {
    if (!request) return;
    setContext(request.context); setMode(request.mode); setSeed(null); setOpenId(null);
  }, [request?.nonce]);

  const run = async (cmd: CommCommand, ok?: string): Promise<boolean> => {
    const key = scopeKey;
    if (!key || !ws || !session) return false;
    setBusy(cmd.record); setNotice(null);
    const out = await api.submit(store(), session.id, ws, cmd);
    if (!still(key)) return false; // the pending entry stays with its own account and group
    setBusy(null);
    setPending(api.pendingFor(store(), session.id, ws));
    if (out.kind === "done" && out.result.status === "accepted") { if (ok) announce(ok); void refresh(); void refreshAttention(); return true; }
    const text = out.kind === "done" && out.result.status === "rejected" ? w.rejected[out.result.code] : out.kind === "expired" ? w.expiredUnknown : w.notConfirmed;
    setNotice(text); announce(text, true);
    if (out.kind === "done" && out.result.status === "rejected" && out.result.code === "audience_changed") void refresh();
    return false;
  };
  const actOn = (v: RecordView): Act => (body, ok) => run(api.command({ record: v.id, ...body } as never), ok);

  const retryPending = async (p: api.Pending) => {
    const key = scopeKey;
    if (!key || !ws || !session) return;
    const out = await api.retry(store(), session.id, ws, p.cmd.op);
    if (!still(key)) return;
    setPending(api.pendingFor(store(), session.id, ws));
    if (out.kind === "expired") setNotice(w.expiredUnknown);
    else if (out.kind === "done") { setNotice(out.result.status === "accepted" ? w.sent : w.rejected[out.result.code]); void refresh(); }
    else setNotice(w.notConfirmed);
  };

  const active = box?.active ?? [];
  const history = [...(box?.history ?? []), ...older.filter(o => !box?.history.some(h => h.id === o.id))];
  const all = [...active, ...history];
  const opened = openId ? all.find(v => v.id === openId) ?? null : null;
  const loadOlder = async () => {
    const key = scopeKey;
    if (!key || !ws || !(more ?? box?.more)) return;
    const next = await api.inbox(ws, more ?? box?.more).catch(() => null);
    if (!next || !still(key)) return;
    setOlder(o => [...o, ...next.history]); setMore(next.more);
  };
  useEffect(() => { setMore(box?.more ?? null); }, [box?.more]);

  // Seen means shown: an ordinary message counts as seen when it is opened, or when its row has been
  // fully on screen for a second with nothing cut off. Important messages and help wait for "Sett".
  const markSeen = useCallback((v: RecordView) => {
    if (v.kind === "message" && v.unseen && !v.important && !v.mine) void actOn(v)({ action: "seen" });
  }, [scopeKey]);
  useEffect(() => { if (opened) markSeen(opened); }, [opened?.id]);

  const openHelpFrom = (v: RecordView) => {
    const to = v.kind === "check" ? [v.from.id]
      : v.parties.filter(p => p.role === "watcher" && p.consent === "accepted" && p.id !== session?.id).map(p => p.id);
    setSeed({ to, context: v.context ? { label: v.context.label, location: v.location as Point | null } : null });
    setContext(null); setOpenId(null); setMode("help");
  };

  const group = acc.groups.find(g => g.id === ws) ?? null;
  const totals = acc.attention?.groups ?? [];
  const waiting = totals.reduce((n, g) => n + g.total, 0);
  // The badge counts everything new or waiting; its colour shows the most important: help, then what needs an answer.
  const level: Level = totals.some(g => g.help > 0) ? "help" : totals.some(g => levelOf(g) === "action") ? "action" : waiting ? "unread" : null;
  const others = totals.filter(g => g.id !== ws && g.total > 0);
  const back = () => { setMode(null); setSeed(null); setContext(null); setOpenId(null); };
  const leaveForm = () => {
    const d = draftKey ? drafts.get(draftKey) : undefined;
    if (d && (d.text.trim() || d.to.length)) { setConfirmDiscard(true); return; }
    if (draftKey) drafts.delete(draftKey);
    back();
  };
  const showOnMap = (close: () => void) => (p: Point) => { close(); onShowOnMap(p); };

  // Not signed in to a server with messages: no envelope at all for private use.
  if (!api.COMM_ENABLED || acc.reachable !== true || (session && !acc.status?.enabled)) return null;

  const label = waiting ? `${w.messages}, ${w.unread(waiting)}` : w.messages;
  const title = mode ? titleOf(mode) : opened ? w.kindTitle[opened.kind] : w.messages;
  return <DialogTrigger isOpen={isOpen} onOpenChange={onOpenChange}>
    <Button ref={triggerRef} className="ghost comm-trigger" aria-label={label} isDisabled={disabled}>
      <CommIcon name="envelope" size={22}/>
      {waiting > 0 && <span className={`comm-badge ${level === "help" ? "urgent" : level === "unread" ? "quiet" : ""}`.trim()} aria-hidden="true">{waiting}</span>}
    </Button>
    <Popover placement="bottom end" className="react-aria-Popover comm-popover"><Dialog className="details comm-panel" aria-label={w.messages}>
      {({ close }) => <>
        {/* One ×: in a form or an opened item it returns to the list (N-2); Escape or a press outside closes (N-3). */}
        <div className="dialog-head"><h2 id="comm-head-title">{title}</h2>
          <CloseButton onPress={mode && session ? leaveForm : opened && session ? back : close}/></div>
        {!session ? <SignIn onDone={() => undefined}/> : <>
          {acc.groups.length > 0 ? <GroupBar groups={acc.groups} ws={ws} onChoose={chooseGroup} locked={!!mode}/>
            : <div className="comm-nogroup"><p>{w.noGroups}</p><Button className="primary" onPress={() => { close(); onOpenGroups(); }}>{w.createGroup}</Button></div>}
          {!mode && !opened && others.map(g => <Button key={g.id} className={`comm-elsewhere${g.help ? " urgent" : ""}`} onPress={() => chooseGroup(g.id)}>
            <CommIcon name={groupIcon(g.icon)}/><span className="comm-elsewhere-name">{g.name}</span>
            <span className="comm-elsewhere-count">{g.help ? w.otherGroupHelp(g.help) : g.total > g.unread ? w.otherGroupWaiting(g.total) : w.otherGroupNew(g.unread)}</span><CommIcon name="chevron" size={16}/>
          </Button>)}
          {lost && <p role="alert">{w.lostAccess}</p>}
          {stale && updatedAt && <p className="meta-line comm-stale" role="status">{w.staleSince(clock(updatedAt))}</p>}
          {notice && <p className="comm-notice" role="status">{notice}</p>}
          {pending.map(p => <div key={p.cmd.op} className="comm-pending" role="status">
            <span>{Date.now() > p.cmd.validUntil ? w.expiredUnknown : w.notConfirmed}</span>
            <Button onPress={() => void retryPending(p)}>{w.tryAgain}</Button>
            <Button onPress={() => { api.forget(store(), session.id, ws!, p.cmd.op); setPending(api.pendingFor(store(), session.id, ws!)); }}>{w.remove}</Button>
          </div>)}
          {ws && dir && group && (mode
            ? <Compose key={`${mode}:${ws}`} mode={mode} dir={dir} group={group.name} seed={seed} context={context} busy={!!busy} acc={session.id} ws={ws}
                draftKey={draftKey!} onSend={async cmd => { const ok = await run(cmd, w.sent); if (ok) { drafts.delete(draftKey!); back(); } return ok; }}/>
            : opened ? <Card v={opened} busy={busy === opened.id} act={actOn(opened)} onHelp={() => openHelpFrom(opened)} onShowOnMap={showOnMap(close)}/>
            : box && <Overview active={active} history={history} more={!!(more ?? box.more)} busy={busy}
                actOn={actOn} onOpen={setOpenId} onHelp={openHelpFrom} onShowOnMap={showOnMap(close)} onSeen={markSeen} onOlder={() => void loadOlder()}
                onCreate={m => { setSeed(null); setContext(null); setMode(m); }}/>)}
        </>}
        <ModalOverlay className="gc-modal-overlay" isOpen={confirmDiscard} isDismissable={false} isKeyboardDismissDisabled>
          <Modal className="gc-modal"><Dialog role="alertdialog" aria-labelledby="comm-discard-title" className="gc-dialog">
            <h2 id="comm-discard-title">{t.discardQuestion}</h2>
            <div className="gc-cluster">
              <Button autoFocus className="primary" onPress={() => setConfirmDiscard(false)}>{t.keepEditing}</Button>
              <Button className="danger" onPress={() => { if (draftKey) drafts.delete(draftKey); setConfirmDiscard(false); back(); }}>{t.discardChanges}</Button>
            </div>
          </Dialog></Modal>
        </ModalOverlay>
      </>}
    </Dialog></Popover>
  </DialogTrigger>;
}

function titleOf(mode: Exclude<Mode, null>): string {
  const w = ct();
  return mode === "message" ? w.newMessage : mode === "check" ? w.askCheckIn : mode === "plan" ? w.arrange : w.askHelp;
}

// ---------- Group ----------

function GroupBar({ groups, ws, onChoose, locked }: { groups: api.Group[]; ws: string | null; onChoose: (id: string) => void; locked: boolean }) {
  const w = ct();
  const g = groups.find(x => x.id === ws);
  if (groups.length === 1 || locked) return <p className="comm-groupbar"><CommIcon name={groupIcon(g?.icon)}/><span>{g?.name}</span></p>;
  return <label className="comm-groupbar comm-groupbar-select"><CommIcon name={groupIcon(g?.icon)}/>
    <select aria-label={w.group} value={ws ?? ""} onChange={e => onChoose(e.target.value)}>
      {groups.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
    </select>
  </label>;
}

// ---------- Overview ----------

const isUrgent = (v: RecordView) => v.needsAction && ((v.kind === "help" && !v.mine) || (v.kind === "plan" && v.myRole === "subject" && (v.phase === "due" || v.phase === "overdue")));

function Overview({ active, history, more, busy, actOn, onOpen, onHelp, onShowOnMap, onSeen, onOlder, onCreate }: {
  active: RecordView[]; history: RecordView[]; more: boolean; busy: string | null; actOn: (v: RecordView) => Act;
  onOpen: (id: string) => void; onHelp: (v: RecordView) => void; onShowOnMap: (p: Point) => void; onSeen: (v: RecordView) => void;
  onOlder: () => void; onCreate: (m: Exclude<Mode, null>) => void;
}) {
  const w = ct();
  const urgent = active.filter(isUrgent);
  // New messages wait for the person to read them, after everything that needs an answer.
  const fresh = (v: RecordView) => v.kind === "message" && !v.needsAction && v.unseen && !v.mine;
  const waiting = [...active.filter(v => v.needsAction && !isUrgent(v)), ...active.filter(fresh)];
  const plans = active.filter(v => !v.needsAction && v.kind === "plan");
  const ongoing = active.filter(v => !v.needsAction && v.kind !== "plan" && !fresh(v));
  const row = (v: RecordView) => <li key={v.id}><Row v={v} onOpen={() => onOpen(v.id)} onSeen={onSeen}/></li>;
  return <div className="comm-overview">
    {urgent.map(v => <Card key={v.id} v={v} busy={busy === v.id} act={actOn(v)} onHelp={() => onHelp(v)} onShowOnMap={onShowOnMap}/>)}
    <div className="comm-actions">
      <Button onPress={() => onCreate("message")}><CommIcon name="message"/>{w.newMessage}</Button>
      <Button onPress={() => onCreate("check")}><CommIcon name="check"/>{w.askCheckIn}</Button>
      <Button onPress={() => onCreate("plan")}><CommIcon name="plan"/>{w.arrange}</Button>
      <Button className="comm-help-button" onPress={() => onCreate("help")}><CommIcon name="help"/>{w.askHelp}</Button>
    </div>
    {waiting.length > 0 && <Section title={w.waitingForYou}>{waiting.map(row)}</Section>}
    {ongoing.length > 0 && <Section title={w.ongoing}>{ongoing.map(row)}</Section>}
    {plans.length > 0 && <Section title={w.agreed}>{plans.map(row)}</Section>}
    {history.length > 0 && <Section title={w.history}>{history.map(row)}</Section>}
    {more && <Button className="comm-older" onPress={onOlder}>{w.showOlder}</Button>}
    {!active.length && !history.length && <p className="section-empty">{w.empty}</p>}
  </div>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="comm-section"><h3>{title}</h3><ul className="comm-rows">{children}</ul></section>;
}

function iconOf(v: RecordView): CommIconName {
  return v.kind === "help" ? "help" : v.kind === "check" ? "check" : v.kind === "plan" ? "plan" : v.important ? "important" : "message";
}

/** One line of what it is and who, one line of the state or text, the relevant time on the right. */
function Row({ v, onOpen, onSeen }: { v: RecordView; onOpen: () => void; onSeen: (v: RecordView) => void }) {
  const w = ct();
  const ref = useRef<HTMLButtonElement | null>(null);
  const subRef = useRef<HTMLSpanElement | null>(null);
  const closed = v.phase === "closed";
  useEffect(() => {
    if (!(v.kind === "message" && v.unseen && !v.important && !v.mine) || !ref.current || !("IntersectionObserver" in window)) return;
    let timer: number | undefined;
    const io = new IntersectionObserver(([e]) => {
      const whole = !!subRef.current && subRef.current.scrollWidth <= subRef.current.clientWidth + 1;
      if (e.intersectionRatio >= 0.99 && whole) timer = window.setTimeout(() => onSeen(v), 1000);
      else window.clearTimeout(timer);
    }, { threshold: [0, 0.99] });
    io.observe(ref.current);
    return () => { io.disconnect(); window.clearTimeout(timer); };
  }, [v.id, v.unseen]);

  const subject = v.parties.find(p => p.role === "subject");
  let titleText: string, sub: string, side = clock(Date.parse(v.createdAt)), state: string | null = null, urgent = false;
  if (v.kind === "help") {
    titleText = v.mine ? w.youAskedHelp : w.needsHelp(v.from.name);
    sub = v.text || (v.helper ? w.helping(v.helper.name) : "");
    if (v.aged && !closed) state = w.openSince(clock(Date.parse(v.createdAt)));
    urgent = !closed;
  } else if (v.kind === "check") {
    const q = w.prompts[v.prompt!];
    titleText = v.mine ? q : `${v.from.name}: ${q}`;
    const answered = v.parties.filter(p => p.answer).length;
    const mine = v.parties.find(p => p.role === "recipient" && !v.mine);
    sub = v.mine ? w.answeredCount(answered, v.parties.length) : mine?.answer ? w.youAnswered(answerText(v, mine.answer)) : "";
  } else if (v.kind === "plan") {
    titleText = v.myRole === "subject" ? w.you : subject?.name ?? v.from.name;
    sub = `${w.prompts[v.prompt!]} ${v.dueAt ? timeOnly(Date.parse(v.dueAt)) : ""}`;
    side = v.dueAt ? dayLabel(Date.parse(v.dueAt)) : side;
    if (v.myRole === "invited") state = w.wantsYouInformed(v.from.name);
    else if (v.phase === "proposed" && v.myRole === "subject") state = w.asksYouToCheckIn(v.from.name);
    else if (v.phase === "due") state = w.timeToCheckIn;
    else if (v.phase === "overdue") { state = w.noReplyYet; urgent = true; }
  } else {
    titleText = v.mine ? w.toNames(v.audience.map(a => a.name).join(", ")) : v.from.name;
    sub = v.text;
  }
  if (closed && v.kind !== "message") state = outcomeText(v);
  const bold = v.unseen && !closed && !v.mine;
  return <Button ref={ref} className={`comm-row${urgent ? " urgent" : ""}${bold ? " unseen" : ""}`} onPress={onOpen} data-comm-id={v.id} data-comm-kind={v.kind}>
    <CommIcon name={iconOf(v)} className={`kind-${v.kind}${v.important ? " important" : ""}`}/>
    <span className="comm-row-main">
      <span className="comm-row-title">{titleText}</span>
      {sub && <span ref={subRef} className="comm-row-sub">{sub}</span>}
      {state && <span className={`comm-row-state${urgent ? " urgent" : ""}`}>{state}</span>}
    </span>
    <span className="comm-row-side">{side}</span>
    <CommIcon name="chevron" size={16} className="comm-row-chevron"/>
  </Button>;
}

// ---------- Sign in ----------

export function SignIn({ onDone }: { onDone: () => void }) {
  const w = ct();
  const [email, setEmail] = useState(""), [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  return <form className="gc-stack comm-signin" onSubmit={async e => {
    e.preventDefault(); setBusy(true); setError(null);
    try { if (!(await accountSignIn(email.trim(), password))) setError(w.signInFailed); else onDone(); }
    catch { setError(w.noServer); }
    finally { setBusy(false); }
  }}>
    <label className="gc-field">{w.email}<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)}/></label>
    <label className="gc-field">{w.password}<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)}/></label>
    {error && <p className="gc-field-error" role="alert">{error}</p>}
    <Button type="submit" className="primary" isDisabled={busy}>{w.signIn}</Button>
  </form>;
}

// ---------- Forms ----------

function joinNames(names: string[]): string {
  const w = ct();
  if (names.length <= 3) return names.join(", ");
  return w.andMore(names.slice(0, 2).join(", "), names.length - 2);
}

/** Who gets it: one, several or everyone in the group, with the audience spelled out before sending. */
function Recipients({ dir, group, selected, onChange, legend, exclude = [] }: {
  dir: DirectoryResponse; group: string; selected: string[]; onChange: (ids: string[]) => void; legend: string; exclude?: string[];
}) {
  const w = ct();
  const [query, setQuery] = useState("");
  const list = dir.people.filter(p => !exclude.includes(p.id));
  const shown = query ? list.filter(p => p.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())) : list;
  const all = list.length > 0 && list.every(p => selected.includes(p.id));
  const names = list.filter(p => selected.includes(p.id)).map(p => p.name);
  return <fieldset className="comm-people">
    <div className="comm-people-head"><legend>{legend}</legend>
      {list.length > 1 && <Button className="link-button" onPress={() => onChange(all ? [] : list.map(p => p.id))}>{all ? w.clearAll : w.selectAll}</Button>}
    </div>
    {list.length > 8 && <label className="gc-field comm-search"><span className="visually-hidden">{w.search}</span>
      <input type="search" placeholder={w.search} value={query} onChange={e => setQuery(e.target.value)}/></label>}
    <div className="comm-people-list">
      {shown.map(p => <label key={p.id} className="comm-check"><input type="checkbox" checked={selected.includes(p.id)}
        onChange={e => onChange(e.target.checked ? [...selected, p.id] : selected.filter(x => x !== p.id))}/>{p.name}</label>)}
    </div>
    {names.length > 0 && <p className="comm-audience" aria-live="polite"><CommIcon name="lock" size={16}/>
      {w.visibleTo(all && list.length > 3 ? w.everyoneIn(group) : joinNames(names))}</p>}
  </fieldset>;
}

function localDefault(hours = 2): string {
  const d = new Date(Date.now() + hours * 3600_000);
  d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
/** The chosen local time as wall time + offset in this device's zone; the earlier one on an autumn repeat. */
function zoned(local: string): { at: string; zone: string; instant: number } | null {
  const z = zone();
  const [first] = zonedInstants(local, z);
  return first == null ? null : { at: zonedLabel(first, z), zone: z, instant: first };
}

function Compose({ mode, dir, group, seed, context, busy, acc, ws, draftKey, onSend }: {
  mode: Exclude<Mode, null>; dir: DirectoryResponse; group: string; seed: HelpSeed | null; context: CommContext | null; busy: boolean; acc: string; ws: string;
  draftKey: string; onSend: (cmd: CommCommand) => Promise<boolean>;
}) {
  const w = ct();
  const helpKey = `gc-comm-help-to-v1:${acc}:${ws}`;
  const ctxIn = context ?? seed?.context ?? null;
  // Help goes to the same people as last time in this group unless a check-in suggests others.
  const initialTo = mode === "help" ? (seed?.to ?? JSON.parse(store().getItem(helpKey) ?? "[]") as string[]).filter(id => dir.people.some(p => p.id === id)) : [];
  // A kept draft wins, except that people who left the group are dropped from it.
  const kept = drafts.get(draftKey);
  const present = (ids: string[]) => ids.filter(id => id === dir.self.id || dir.people.some(p => p.id === id));
  const [to, setTo] = useState<string[]>(kept && !seed ? present(kept.to) : initialTo);
  const [text, setText] = useState(kept?.text ?? "");
  const [important, setImportant] = useState(kept?.important ?? false);
  const [prompt, setPrompt] = useState<CheckPrompt>(kept?.prompt ?? "ok");
  const [subject, setSubject] = useState<string>(kept && present([kept.subject]).length ? kept.subject : dir.self.id);
  const [planPrompt, setPlanPrompt] = useState<PlanPrompt>(kept?.planPrompt ?? "arrive_by");
  const [when, setWhen] = useState(kept?.when ?? localDefault());
  const [grace, setGrace] = useState<number>(kept?.grace ?? LIMITS.graceMinutes.default);
  const [notify, setNotify] = useState(kept?.notify ?? true);
  useEffect(() => {
    // Help starts with last time's people ticked; that alone is not a change worth asking about.
    const changed = text.trim() !== "" || (mode === "help" ? to.join() !== initialTo.join() : to.length > 0);
    if (changed) drafts.set(draftKey, { to, text, important, prompt, subject, planPrompt, when, grace, notify });
    else drafts.delete(draftKey);
  }, [to, text, important, prompt, subject, planPrompt, when, grace, notify]);
  const [withContext, setWithContext] = useState(!!ctxIn);
  const [withPlace, setWithPlace] = useState(false);
  const [position, setPosition] = useState<{ point: Point; accuracy: number } | null | "finding" | "failed">(null);
  const [error, setError] = useState<string | null>(null);
  const ref = (id: string) => ({ id, gen: id === dir.self.id ? dir.self.gen : dir.people.find(p => p.id === id)!.gen });
  const names = (ids: string[]) => ids.map(id => dir.people.find(p => p.id === id)?.name ?? w.you).join(", ");
  const due = mode === "plan" ? zoned(when) : null;
  const self = subject === dir.self.id;
  const watcherIds = self ? to : to.filter(id => id !== subject);
  const toldIds = self ? watcherIds : [dir.self.id, ...watcherIds];

  const submit = async () => {
    setError(null);
    const record = crypto.randomUUID();
    const ctx = withContext && ctxIn ? { label: ctxIn.label } : null;
    let cmd: CommCommand;
    if (mode === "plan") {
      if (!due || due.instant < Date.now() + 60_000) { setError(w.rejected.bad_time); return; }
      cmd = api.command({ record, action: "plan", prompt: planPrompt, subject: ref(subject), watchers: watcherIds.map(ref), due: { at: due.at, zone: due.zone },
        graceMinutes: grace, notifyWatchers: notify, context: ctx, location: withPlace && ctxIn?.location ? ctxIn.location : null });
    } else {
      if (!to.length) { setError(w.nobody); return; }
      if (mode === "message") {
        if (!text.trim()) { setError(w.rejected.invalid); return; }
        cmd = api.command({ record, action: "message", to: to.map(ref), text: text.trim(), important });
      } else if (mode === "check") cmd = api.command({ record, action: "check", to: to.map(ref), prompt });
      else {
        const location = withPlace && ctxIn?.location ? ctxIn.location : position && typeof position === "object" ? position.point : null;
        store().setItem(helpKey, JSON.stringify(to));
        cmd = api.command({ record, action: "help", to: to.map(ref), text: text.trim(), location, context: ctx });
      }
    }
    await onSend(cmd);
  };

  return <form className={`gc-stack comm-compose comm-compose-${mode}`} aria-labelledby="comm-head-title" onSubmit={e => { e.preventDefault(); void submit(); }}>
    {ctxIn && <label className="comm-check"><input type="checkbox" checked={withContext} onChange={e => setWithContext(e.target.checked)}/>{w.about(ctxIn.label)}</label>}
    {mode === "plan" ? <>
      <label className="gc-field">{w.whoChecksIn}<select value={subject} onChange={e => { setSubject(e.target.value); setTo(t => t.filter(x => x !== e.target.value)); }}>
        <option value={dir.self.id}>{w.me}</option>{dir.people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <div className="comm-row-fields">
        <label className="gc-field">{w.kind}<select value={planPrompt} onChange={e => setPlanPrompt(e.target.value as PlanPrompt)}>
          <option value="arrive_by">{w.prompts.arrive_by}</option><option value="back_by">{w.prompts.back_by}</option></select></label>
        <WhenField label={w.when} value={when} onChange={setWhen} required/>
      </div>
      <Recipients dir={dir} group={group} selected={to} onChange={setTo} legend={w.whoIsTold} exclude={[subject]}/>
      <p className="meta-line comm-consequence">{notify && toldIds.length && due ? w.consequence(names(toldIds), clock(due.instant + grace * 60_000)) : w.consequenceNone}</p>
      <details className="more-details"><summary className="more-details-summary">{w.moreChoices}</summary>
        <label className="gc-field">{w.grace}<select value={grace} onChange={e => setGrace(Number(e.target.value))}>
          {[0, 5, 15, 30, 60, 120].map(n => <option key={n} value={n}>{w.minutes(n)}</option>)}</select></label>
        <label className="comm-check"><input type="checkbox" checked={notify} onChange={e => setNotify(e.target.checked)}/>{w.notifyIfMissing}</label>
      </details>
    </> : <>
      <Recipients dir={dir} group={group} selected={to} onChange={setTo} legend={w.to}/>
      {mode === "message" && <>
        <label className="gc-field"><span className="visually-hidden">{w.message}</span>
          <textarea aria-label={w.message} placeholder={w.message} required maxLength={LIMITS.textMax} rows={3} value={text} onChange={e => setText(e.target.value)}/></label>
        <label className="comm-check"><input type="checkbox" checked={important} onChange={e => setImportant(e.target.checked)}/>{w.important}</label>
      </>}
      {mode === "check" && <fieldset className="comm-people"><legend>{w.question}</legend>
        {(["ok", "arrived", "checkin", "need_help"] as const).map(p => <label key={p} className="comm-check"><input type="radio" name="comm-prompt" checked={prompt === p} onChange={() => setPrompt(p)}/>{w.prompts[p]}</label>)}
      </fieldset>}
      {mode === "help" && <>
        <label className="gc-field">{w.helpNote}<textarea maxLength={LIMITS.textMax} rows={2} value={text} onChange={e => setText(e.target.value)}/></label>
        {ctxIn?.location ? <label className="comm-check"><input type="checkbox" checked={withPlace} onChange={e => setWithPlace(e.target.checked)}/>{w.showOnMap}: {ctxIn.label}</label>
        : <label className="comm-check"><input type="checkbox" checked={!!position && position !== "failed"} onChange={e => {
            if (!e.target.checked) { setPosition(null); return; }
            setPosition("finding");
            navigator.geolocation?.getCurrentPosition(
              p => setPosition({ point: { type: "Point", coordinates: [Number(p.coords.longitude.toFixed(5)), Number(p.coords.latitude.toFixed(5))] }, accuracy: Math.round(p.coords.accuracy) }),
              () => setPosition("failed"), { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 });
          }}/>{w.sharePosition}</label>}
        {position === "finding" && <p className="meta-line" role="status">{w.findingPosition}</p>}
        {position === "failed" && <p className="gc-field-error" role="alert">{w.positionFailed}</p>}
        {position && typeof position === "object" && <p className="meta-line" role="status">{w.positionFound(position.accuracy)}</p>}
      </>}
    </>}
    {error && <p className="gc-field-error" role="alert">{error}</p>}
    <Button type="submit" className={mode === "help" ? "comm-help-send" : "primary"} isDisabled={busy || position === "finding"}>
      {mode === "help" && <CommIcon name="help"/>}{mode === "plan" ? w.arrangeSend : mode === "help" ? w.sendHelp : w.send}</Button>
  </form>;
}

// ---------- Opened items ----------

/**
 * The phone's own date and time picker. It formats the value in the device's language, which can differ
 * from the app's (an English phone shows "12/05/2026, 02:00 PM" in a Norwegian app). Only then the chosen
 * time is repeated underneath in the app's own words, so nobody has to translate it.
 */
function WhenField({ label, value, onChange, required }: { label: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  // The native control formats the value after the browser's or the phone's own settings, which
  // may differ from the app language (for example 12-hour time or month-first dates). The line
  // under it always says the chosen time in the app language, so the deadline is never ambiguous.
  const z = value ? zoned(value) : null;
  return <label className="gc-field">{label}
    <input type="datetime-local" required={required} value={value} onChange={e => onChange(e.target.value)}/>
    {z && <span className="meta-line comm-when" data-when={new Date(z.instant).toISOString()}>{dayLabel(z.instant, true)}, {timeOnly(z.instant)}</span>}
  </label>;
}

function clock(instant: number): string {
  const lang = getLanguage() === "en" ? "en-GB" : "nb-NO";
  const d = new Date(instant);
  const diff = dayDiff(instant);
  const time = timeOnly(instant);
  const w = ct();
  if (diff === 0) return time;
  if (diff === 1) return `${w.tomorrow} ${time}`;
  return `${d.toLocaleDateString(lang, { day: "numeric", month: "short" })} ${time}`;
}
function dayDiff(instant: number): number {
  const day = new Date(instant); day.setHours(0, 0, 0, 0);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((day.getTime() - today.getTime()) / 86_400_000);
}
const timeOnly = (instant: number) => new Date(instant).toLocaleTimeString(getLanguage() === "en" ? "en-GB" : "nb-NO", { hour: "2-digit", minute: "2-digit" });
/** "I dag", "I morgen", a weekday within the week, else a date. */
function dayLabel(instant: number, full = false): string {
  const w = ct(), lang = getLanguage() === "en" ? "en-GB" : "nb-NO";
  const diff = dayDiff(instant);
  const cap = (s: string) => s.charAt(0).toLocaleUpperCase(lang) + s.slice(1);
  if (diff === 0) return cap(w.today);
  if (diff === 1) return cap(w.tomorrow);
  if (diff > 1 && diff < 7) return cap(new Date(instant).toLocaleDateString(lang, { weekday: "long" }));
  if (!full) return new Date(instant).toLocaleDateString(lang, { day: "numeric", month: "short" });
  const sameYear = new Date(instant).getFullYear() === new Date().getFullYear();
  return cap(new Date(instant).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long", ...(sameYear ? {} : { year: "numeric" }) }));
}

function outcomeText(v: RecordView): string {
  const w = ct();
  if (v.outcome === "aged" && v.kind === "check") return v.parties.some(p => p.answer) ? w.outcomes.done : w.outcomes.expired;
  return v.outcome ? w.outcomes[v.outcome] : "";
}
function answerText(v: RecordView, a: Answer): string {
  const w = ct();
  return v.prompt === "need_help" && a === "need_help" ? w.answerHelpYes : w.answers[a];
}

/** The ⋯ menu for actions people use rarely (move, cancel, leave): out of the way of the answers. */
function MoreMenu({ items }: { items: { id: string; label: string; run: () => void }[] }) {
  const w = ct();
  if (!items.length) return null;
  return <MenuTrigger>
    <Button className="ghost comm-more" aria-label={w.more}><CommIcon name="more"/></Button>
    <Popover placement="bottom end"><Menu aria-label={w.more} onAction={k => items.find(i => i.id === k)?.run()}>
      {items.map(i => <MenuItem key={i.id} id={i.id}>{i.label}</MenuItem>)}
    </Menu></Popover>
  </MenuTrigger>;
}

function CardHead({ icon, kind, title, sub, menu, urgent }: { icon: CommIconName; kind: string; title: ReactNode; sub?: ReactNode; menu?: ReactNode; urgent?: boolean }) {
  return <div className="comm-card-head">
    <CommIcon name={icon} size={22} className={`kind-${kind}${urgent ? " urgent" : ""}`}/>
    <div className="comm-card-title"><p className="comm-title">{title}</p>{sub && <p className="meta-line">{sub}</p>}</div>
    {menu}
  </div>;
}

function Card({ v, busy, act, onHelp, onShowOnMap }: { v: RecordView; busy: boolean; act: Act; onHelp: () => void; onShowOnMap: (p: Point) => void }) {
  const w = ct();
  const closed = v.phase === "closed";
  const sent = clock(Date.parse(v.createdAt));
  const place = v.location && <ActionButton icon="show" label={w.showOnMap} className="link-button comm-place" onPress={() => onShowOnMap(v.location as Point)}/>;
  const ctx = v.context && <p className="meta-line">{w.about(v.context.label)}</p>;
  const outcome = closed && <p className="comm-state">{outcomeText(v)}</p>;

  if (v.kind === "message") return <article className={`comm-card${v.important ? " important" : ""}`} data-comm-kind="message" data-comm-id={v.id}>
    <CardHead icon={iconOf(v)} kind="message" title={v.mine ? w.toNames(v.audience.map(a => a.name).join(", ")) : v.from.name}
      sub={<>{sent}{v.important && <> · <span className="comm-tag">{w.important}</span></>}</>}/>
    <p className="comm-text">{v.text}</p>
    {v.important && v.unseen && <Button className="primary" isDisabled={busy} onPress={() => void act({ action: "seen" })}>{w.seen}</Button>}
  </article>;

  if (v.kind === "help") {
    const me = v.parties.find(p => !v.mine && p.role === "recipient");
    return <article className={`comm-card${closed ? "" : " help"}`} data-comm-kind="help" data-comm-id={v.id}>
      <CardHead icon="help" kind="help" urgent={!closed} title={v.mine ? w.youAskedHelp : w.needsHelp(v.from.name)}
        sub={v.aged && !closed ? w.openSince(sent) : sent}
        menu={v.mine && !closed ? <MoreMenu items={[{ id: "cancel", label: w.cancelRequest, run: () => void act({ action: "cancel" }) }]}/> : undefined}/>
      {v.text && <p className="comm-text">{v.text}</p>}
      {ctx}{place}
      {v.helper && <p className="comm-state">{!v.mine && me?.id === v.helper.id ? w.agreedWithYou : w.helping(v.helper.name)}</p>}
      {v.mine && !closed && <ul className="comm-parties">{v.parties.map(p => <li key={p.id}>
        <span>{p.name}</span><span className="meta-line">{p.offer === "offered" ? w.canHelp : p.seenAt ? w.seenBy : ""}</span>
        {p.offer === "offered" && v.helper?.id !== p.id && <Button isDisabled={busy} onPress={() => void act({ action: "confirm", helper: p.id })}>{w.choose}</Button>}
      </li>)}</ul>}
      {outcome}
      {!closed && (v.mine
        ? <Button className="primary" isDisabled={busy} onPress={() => void act({ action: "resolve" })}>{w.done}</Button>
        : me?.offer === "offered"
          ? <div className="comm-pair"><span className="comm-state">{w.offerSent}</span><Button isDisabled={busy} onPress={() => void act({ action: "withdraw_offer" })}>{w.withdrawOffer}</Button></div>
          : <div className="comm-pair">
              <Button className="primary comm-wide" isDisabled={busy} onPress={() => void act({ action: "offer" }, w.offerSent)}>{w.iCanHelp}</Button>
              {me?.seenAt ? <span className="comm-state">{w.youSaw}</span> : <Button isDisabled={busy} onPress={() => void act({ action: "seen" })}>{w.seen}</Button>}
            </div>)}
    </article>;
  }

  if (v.kind === "check") {
    const me = v.parties.find(p => !v.mine && p.role === "recipient");
    const q = w.prompts[v.prompt!];
    return <article className="comm-card" data-comm-kind="check" data-comm-id={v.id}>
      <CardHead icon="check" kind="check" title={v.mine ? q : `${v.from.name}: ${q}`} sub={sent}
        menu={v.mine && !closed ? <MoreMenu items={[{ id: "end", label: w.end, run: () => void act({ action: "resolve" }) }]}/> : undefined}/>
      {v.mine ? <ul className="comm-parties">{v.parties.map(p => <li key={p.id}><span>{p.name}</span>
          <span className={p.answer === "need_help" ? "comm-answer urgent" : "comm-answer"}>{p.answer ? answerText(v, p.answer) : w.waiting}</span></li>)}</ul>
        : <Answers v={v} mine={me?.answer ?? null} busy={busy || closed} act={act} onHelp={onHelp}/>}
      {outcome}
    </article>;
  }
  return <Plan v={v} busy={busy} act={act} onHelp={onHelp} outcome={outcome} ctx={ctx} place={place}/>;
}

/** One main answer, the other answers small and side by side, help apart in red. */
function AnswerButtons({ v, busy, onAnswer }: { v: RecordView; busy: boolean; onAnswer: (a: Answer) => void }) {
  const w = ct();
  const [main, ...rest] = allowedAnswers(v.prompt!);
  const help = rest.filter(a => a === "need_help");
  const small = rest.filter(a => a !== "need_help");
  const icon = (a: Answer): CommIconName | null => a === "delayed" ? "clock" : a === "contact_me" ? "phone" : null;
  return <div className="comm-answers">
    <Button className="primary comm-main-answer" isDisabled={busy} onPress={() => onAnswer(main)}><CommIcon name="done"/>{answerText(v, main)}</Button>
    {small.length > 0 && <div className="comm-small-answers">{small.map(a => <Button key={a} isDisabled={busy} onPress={() => onAnswer(a)}>
      {icon(a) && <CommIcon name={icon(a)!}/>}{v.prompt === "need_help" ? answerText(v, a) : w.answersShort[a] ?? answerText(v, a)}</Button>)}</div>}
    {help.map(a => <Button key={a} className="comm-help-answer" isDisabled={busy} onPress={() => onAnswer(a)}><CommIcon name="help"/>{answerText(v, a)}</Button>)}
  </div>;
}

function Answers({ v, mine, busy, act, onHelp }: { v: RecordView; mine: Answer | null; busy: boolean; act: Act; onHelp: () => void }) {
  const w = ct();
  const [changing, setChanging] = useState(false);
  if (mine && !changing) return <>
    <p className={mine === "need_help" ? "comm-answer urgent" : "comm-answer"}>{w.youAnswered(answerText(v, mine))}</p>
    {mine === "need_help" && <Button className="comm-help-send" onPress={onHelp}><CommIcon name="help"/>{w.askHelp}</Button>}
    {v.phase !== "closed" && <Button isDisabled={busy} onPress={() => setChanging(true)}>{w.changeAnswer}</Button>}
  </>;
  return <AnswerButtons v={v} busy={busy} onAnswer={async a => { if (await act({ action: "answer", answer: a }, w.answered)) setChanging(false); }}/>;
}

function Plan({ v, busy, act, onHelp, outcome, ctx, place }: {
  v: RecordView; busy: boolean; act: Act; onHelp: () => void; outcome: ReactNode; ctx: ReactNode; place: ReactNode;
}) {
  const w = ct();
  const [moving, setMoving] = useState(false);
  const [when, setWhen] = useState(() => v.due?.at.slice(0, 16) ?? localDefault());
  const [error, setError] = useState<string | null>(null);
  const subject = v.parties.find(p => p.role === "subject") ?? null;
  const closed = v.phase === "closed";
  const watchers = v.parties.filter(p => p.role === "watcher" && p.id !== subject?.id);
  const iAmSubject = v.myRole === "subject";
  const due = v.dueAt ? `${dayLabel(Date.parse(v.dueAt))}, ${timeOnly(Date.parse(v.dueAt))}` : "";
  const state = closed ? null : v.phase === "due" ? w.timeToCheckIn : v.phase === "overdue" ? w.noReplyYet : null;
  const others = (iAmSubject ? watchers : [subject, ...watchers].filter(Boolean)).map(p => p!.name + (p!.consent === "invited" ? ` (${w.invitedState.toLowerCase()})`
    : p!.consent === "declined" || p!.consent === "left" ? ` (${w.declinedState.toLowerCase()})` : ""));
  const cls = `comm-card${v.needsAction && (v.phase === "due" || v.phase === "overdue") ? " due" : ""}`;
  const head = (title: string, menu?: ReactNode) => <CardHead icon="plan" kind="plan" title={title} sub={due} menu={menu}/>;

  if (v.myRole === "invited") return <article className={cls} data-comm-kind="plan" data-comm-id={v.id}>
    {head(`${subject?.name ?? v.from.name}: ${w.prompts[v.prompt!]}`)}
    <p className="comm-text">{w.wantsYouInformed(v.from.name)}</p>
    <div className="comm-pair"><Button className="primary comm-wide" isDisabled={busy} onPress={() => void act({ action: "accept" })}>{w.accept}</Button>
      <Button isDisabled={busy} onPress={() => void act({ action: "decline" })}>{w.decline}</Button></div>
  </article>;
  if (iAmSubject && v.phase === "proposed") return <article className={cls} data-comm-kind="plan" data-comm-id={v.id}>
    {head(w.prompts[v.prompt!])}
    <p className="comm-text">{w.asksYouToCheckIn(v.from.name)}</p>{ctx}
    <div className="comm-pair"><Button className="primary comm-wide" isDisabled={busy} onPress={() => void act({ action: "accept" })}>{w.accept}</Button>
      <Button isDisabled={busy} onPress={() => void act({ action: "decline" })}>{w.decline}</Button></div>
  </article>;

  const extend = async () => {
    setError(null);
    const z = zoned(when);
    if (!z || z.instant < Date.now() + 60_000) { setError(w.rejected.bad_time); return; }
    if (await act({ action: "extend", due: { at: z.at, zone: z.zone }, scheduleRev: v.scheduleRev })) setMoving(false);
  };
  const menu: { id: string; label: string; run: () => void }[] = [];
  if (!closed && iAmSubject) menu.push({ id: "move", label: w.changeTime, run: () => setMoving(true) });
  if (!closed && (iAmSubject || v.mine)) menu.push({ id: "cancel", label: w.cancelRequest, run: () => void act({ action: "cancel" }) });
  if (!closed && v.myRole === "watcher" && !v.mine) menu.push({ id: "leave", label: w.leave, run: () => void act({ action: "leave" }) });

  return <article className={cls} data-comm-kind="plan" data-comm-id={v.id}>
    {head(iAmSubject ? w.prompts[v.prompt!] : `${subject?.name ?? ""}: ${w.prompts[v.prompt!]}`, <MoreMenu items={menu}/>)}
    {others.length > 0 && <p className="meta-line">{iAmSubject ? w.agreementWith(others.join(", ")) : `${w.watchers}: ${others.join(", ")}`}</p>}
    {state && <p className={`comm-state${v.phase === "overdue" ? " urgent" : ""}`}>{state}</p>}
    {ctx}{place}
    {subject?.answer && !iAmSubject && <p className={subject.answer === "need_help" ? "comm-answer urgent" : "comm-answer"}>{w.answers[subject.answer]}</p>}
    {v.followUp && <p className="meta-line">{w.followingUp(v.followUp.name)}</p>}
    {iAmSubject && !closed && <>
      {subject?.answer && !moving && <p className={subject.answer === "need_help" ? "comm-answer urgent" : "comm-answer"}>{w.youAnswered(w.answers[subject.answer])}</p>}
      {moving ? <div className="comm-move">
        <WhenField label={w.changeTime} value={when} onChange={setWhen}/>
        <div className="comm-pair"><ActionButton icon="save" label={w.save} className="primary comm-wide" isDisabled={busy} onPress={() => void extend()}/>
          <Button onPress={() => setMoving(false)}>{w.cancel}</Button></div>
      </div> : <AnswerButtons v={v} busy={busy} onAnswer={async a => { if (await act({ action: "answer", answer: a }, w.answered) && a === "delayed") setMoving(true); }}/>}
      {subject?.answer === "need_help" && <Button className="comm-help-send" onPress={onHelp}><CommIcon name="help"/>{w.askHelp}</Button>}
      {error && <p className="gc-field-error" role="alert">{error}</p>}
    </>}
    {outcome}
    {!closed && !iAmSubject && v.phase === "overdue" && !v.followUp && <Button className="primary" isDisabled={busy} onPress={() => void act({ action: "follow_up" })}>{w.followUp}</Button>}
  </article>;
}

export const useCommRequest = () => {
  const [request, setRequest] = useState<{ mode: Exclude<Mode, null>; context: CommContext | null; nonce: number } | null>(null);
  const open = useCallback((mode: Exclude<Mode, null>, context: CommContext | null) => setRequest({ mode, context, nonce: Date.now() }), []);
  return useMemo(() => ({ request, open }), [request, open]);
};
