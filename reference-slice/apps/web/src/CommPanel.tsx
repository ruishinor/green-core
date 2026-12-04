// Messages, help requests and check-ins in one panel, opened from the envelope next to Settings
// (GC-ADR-005). The panel keeps its state while closed, so a draft or an open answer survives
// closing it and new records keep arriving without disturbing what the person is typing.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Button, Dialog, DialogTrigger, Popover } from "react-aria-components";
import {
  allowedAnswers, zonedInstants, zonedLabel, LIMITS,
  type Answer, type CheckPrompt, type CommCommand, type DirectoryResponse, type InboxResponse, type PlanPrompt, type RecordView,
} from "@gc/domain";
import * as api from "./comm-client.ts";
import { ct } from "./comm-i18n.ts";
import { getLanguage } from "./i18n.ts";
import { CloseButton } from "./ui/CloseButton.tsx";
import { announce } from "./ui/announce.tsx";

type Point = { type: "Point"; coordinates: [number, number] };
export interface CommContext { label: string; location: Point | null }
type Mode = null | "message" | "check" | "plan" | "help";
interface HelpSeed { to: string[]; context: CommContext | null }

const POLL_MS = 15_000;
const store = () => window.localStorage;

export function CommPanel({ isOpen, onOpenChange, triggerRef, disabled, request, onShowOnMap }: {
  isOpen: boolean; onOpenChange: (open: boolean) => void; triggerRef?: RefObject<HTMLButtonElement | null>; disabled?: boolean;
  /** Opening from a record (task, route, place): which form, and the context it offers to attach. */
  request?: { mode: Exclude<Mode, null>; context: CommContext | null; nonce: number } | null;
  onShowOnMap: (point: Point) => void;
}) {
  const w = ct();
  const [session, setSession] = useState<api.Session | null | undefined>(undefined);
  const [offline, setOffline] = useState(false);
  const [groups, setGroups] = useState<api.Group[]>([]);
  const [ws, setWs] = useState<string | null>(null);
  const [dir, setDir] = useState<DirectoryResponse | null>(null);
  const [box, setBox] = useState<InboxResponse | null>(null);
  const [older, setOlder] = useState<RecordView[]>([]);
  const [more, setMore] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [stale, setStale] = useState(false);
  const [lost, setLost] = useState(false);
  const [mode, setMode] = useState<Mode>(null);
  const [seed, setSeed] = useState<HelpSeed | null>(null);
  const [context, setContext] = useState<CommContext | null>(null);
  const [pending, setPending] = useState<api.Pending[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const attention = useRef<Set<string> | null>(null);

  const scope = session && ws ? { acc: session.id, ws } : null;
  const reset = useCallback(() => {
    setBox(null); setOlder([]); setMore(null); setDir(null); setPending([]); setMode(null); attention.current = null;
  }, []);

  // Session and groups.
  const start = useCallback(async () => {
    try {
      const s = await api.currentSession();
      setOffline(false);
      setSession(s);
      if (!s) { reset(); return; }
      const g = await api.groups();
      setGroups(g);
      const saved = store().getItem("gc-comm-group-v1:" + s.id);
      setWs(g.find(x => x.id === saved)?.id ?? g[0]?.id ?? null);
    } catch { setOffline(true); setSession(s => s ?? null); }
  }, [reset]);
  useEffect(() => { void start(); }, [start]);

  const refresh = useCallback(async () => {
    if (!scope) return;
    try {
      const [d, b] = await Promise.all([api.people(scope.ws), api.inbox(scope.ws)]);
      setDir(d); setBox(b); setUpdatedAt(Date.now()); setStale(false); setLost(false);
      setPending(api.pendingFor(store(), scope.acc, scope.ws));
      cue(b, attention);
    } catch (e) {
      if (e instanceof api.HttpError && (e.status === 404 || e.status === 403)) { reset(); setLost(true); return; }
      if (e instanceof api.HttpError && (e.status === 401 || e.status === 409)) { reset(); setSession(null); return; }
      setStale(true);
    }
  }, [scope?.acc, scope?.ws, reset]);
  useEffect(() => {
    if (!scope) return;
    void refresh();
    const tick = () => { if (document.visibilityState === "visible") void refresh(); };
    const id = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("online", tick);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", tick); window.removeEventListener("online", tick); };
  }, [refresh, scope?.acc, scope?.ws]);

  useEffect(() => { if (isOpen) void refresh(); }, [isOpen]);

  // Contextual entry: open the requested form with its context.
  useEffect(() => {
    if (!request) return;
    setContext(request.context); setMode(request.mode); setSeed(null);
  }, [request?.nonce]);

  const run = async (cmd: CommCommand, ok?: string): Promise<boolean> => {
    if (!scope) return false;
    setBusy(cmd.record); setNotice(null);
    const out = await api.submit(store(), scope.acc, scope.ws, cmd);
    setBusy(null);
    setPending(api.pendingFor(store(), scope.acc, scope.ws));
    if (out.kind === "done" && out.result.status === "accepted") { if (ok) announce(ok); void refresh(); return true; }
    const text = out.kind === "done" && out.result.status === "rejected" ? w.rejected[out.result.code] : out.kind === "expired" ? w.expiredUnknown : w.notConfirmed;
    setNotice(text); announce(text, true);
    if (out.kind === "done" && out.result.status === "rejected" && out.result.code === "audience_changed") void refresh();
    return false;
  };
  const act = (v: RecordView, body: Record<string, unknown> & { action: CommCommand["action"] }, ok?: string) =>
    run(api.command({ record: v.id, ...body } as never), ok);

  const retryPending = async (p: api.Pending) => {
    if (!scope) return;
    const out = await api.retry(store(), scope.acc, scope.ws, p.cmd.op);
    setPending(api.pendingFor(store(), scope.acc, scope.ws));
    if (out.kind === "expired") setNotice(w.expiredUnknown);
    else if (out.kind === "done") { setNotice(out.result.status === "accepted" ? w.sent : w.rejected[out.result.code]); void refresh(); }
    else setNotice(w.notConfirmed);
  };

  const active = box?.active ?? [];
  const waiting = active.filter(v => v.needsAction).length;
  const history = [...(box?.history ?? []), ...older.filter(o => !box?.history.some(h => h.id === o.id))];
  const loadOlder = async () => {
    if (!scope || !(more ?? box?.more)) return;
    const next = await api.inbox(scope.ws, more ?? box?.more);
    setOlder(o => [...o, ...next.history]); setMore(next.more);
  };
  useEffect(() => { setMore(box?.more ?? null); }, [box?.more]);
  // Opening an ordinary message marks it as seen; important ones wait for "Sett".
  useEffect(() => {
    if (!isOpen || !box) return;
    for (const v of box.history) if (v.kind === "message" && v.unseen && !v.important) void act(v, { action: "seen" });
  }, [isOpen, box]);

  const openHelpFrom = (v: RecordView) => {
    const to = v.kind === "check" ? [v.from.id]
      : v.parties.filter(p => p.role === "watcher" && p.consent === "accepted").map(p => p.id);
    setSeed({ to, context: null }); setContext(null); setMode("help");
  };

  const label = waiting ? `${w.messages}, ${w.unread(waiting)}` : w.messages;
  return <DialogTrigger isOpen={isOpen} onOpenChange={onOpenChange}>
    <Button ref={triggerRef} className="ghost comm-trigger" aria-label={label} isDisabled={disabled}>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6 8.5 7 8.5-7"/></svg>
      {waiting > 0 && <span className={`comm-badge${active.some(v => v.kind === "help" && v.needsAction) ? " urgent" : ""}`} aria-hidden="true">{waiting}</span>}
    </Button>
    <Popover placement="bottom end" className="react-aria-Popover comm-popover"><Dialog className="details comm-panel" aria-label={w.messages}>
      {({ close }) => <>
        {/* One ×: in a form it returns to the list (N-2); Escape or a press outside closes the panel (N-3). */}
        <div className="dialog-head"><h2 id="comm-head-title">{mode && session ? titleOf(mode) : w.messages}</h2>
          <CloseButton onPress={mode && session ? () => { setMode(null); setSeed(null); setContext(null); } : close}/></div>
        {session === undefined ? null : !session ? <SignIn offline={offline} onDone={() => void start()}/> : <>
          {groups.length > 1 && <label className="comm-group">{w.group}<select value={ws ?? ""} onChange={e => { reset(); setWs(e.target.value); store().setItem("gc-comm-group-v1:" + session.id, e.target.value); }}>
            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>}
          {!groups.length && <p>{w.noGroups}</p>}
          {lost && <p role="alert">{w.lostAccess}</p>}
          {stale && updatedAt && <p className="meta-line comm-stale" role="status">{w.staleSince(clock(updatedAt))}</p>}
          {notice && <p className="comm-notice" role="status">{notice}</p>}
          {pending.map(p => <div key={p.cmd.op} className="comm-pending" role="status">
            <span>{Date.now() > p.cmd.validUntil ? w.expiredUnknown : w.notConfirmed}</span>
            <Button onPress={() => void retryPending(p)}>{w.tryAgain}</Button>
            <Button onPress={() => { api.forget(store(), session.id, ws!, p.cmd.op); setPending(api.pendingFor(store(), session.id, ws!)); }}>{w.remove}</Button>
          </div>)}
          {ws && dir && <>
            {mode ? <Compose key={mode} mode={mode} dir={dir} seed={seed} context={context} busy={!!busy} acc={session.id} ws={ws}
              onSend={async cmd => { const ok = await run(cmd, w.sent); if (ok) { setMode(null); setSeed(null); setContext(null); } return ok; }}/>
            : <div className="comm-actions">
              <Button className="primary" onPress={() => setMode("message")}>{w.newMessage}</Button>
              <Button onPress={() => setMode("check")}>{w.askCheckIn}</Button>
              <Button onPress={() => setMode("plan")}>{w.arrange}</Button>
              <Button className="comm-help-button" onPress={() => { setSeed(null); setMode("help"); }}>{w.askHelp}</Button>
            </div>}
            {!mode && <>
              {active.length > 0 && <ul className="comm-list" aria-label={w.messages}>
                {active.map(v => <li key={v.id}><Card v={v} busy={busy === v.id} act={(b, ok) => act(v, b, ok)} onHelp={() => openHelpFrom(v)} onShowOnMap={p => { close(); onShowOnMap(p); }}/></li>)}
              </ul>}
              {history.length > 0 && <section className="gc-section comm-history" aria-labelledby="comm-history-title">
                <div className="section-head"><h3 id="comm-history-title">{w.history}</h3></div>
                <ul className="comm-list">{history.map(v => <li key={v.id}><Card v={v} busy={busy === v.id} act={(b, ok) => act(v, b, ok)} onHelp={() => openHelpFrom(v)} onShowOnMap={p => { close(); onShowOnMap(p); }}/></li>)}</ul>
                {(more ?? box?.more) && <Button onPress={() => void loadOlder()}>{w.showOlder}</Button>}
              </section>}
              {box && !active.length && !history.length && <p className="section-empty">{w.empty}</p>}
            </>}
          </>}
          {!mode && <Device session={session} onSignOut={async () => { await api.disablePush().catch(() => undefined); await api.signOut(); reset(); setSession(null); }}/>}
        </>}
      </>}
    </Dialog></Popover>
  </DialogTrigger>;
}

function titleOf(mode: Exclude<Mode, null>): string {
  const w = ct();
  return mode === "message" ? w.newMessage : mode === "check" ? w.askCheckIn : mode === "plan" ? w.arrange : w.askHelp;
}

// ---------- Attention while the app is open ----------

function cue(b: InboxResponse, seen: { current: Set<string> | null }) {
  const keys = b.active.filter(v => v.needsAction && (v.kind === "help" || v.important || v.phase === "due" || v.phase === "overdue"))
    .map(v => `${v.id}:${v.kind === "plan" ? v.phase + v.scheduleRev : "n"}`);
  const first = seen.current === null;
  const fresh = first ? [] : keys.filter(k => !seen.current!.has(k));
  seen.current = new Set(keys);
  if (!fresh.length) return;
  const v = b.active.find(x => fresh[0].startsWith(x.id))!;
  const w = ct();
  announce(v.kind === "help" ? w.newHelp(v.from.name) : v.kind === "plan" ? w.newDue : w.newImportant(v.from.name), true);
  if (store().getItem("gc-comm-sound-v1") !== "0") tone(v.kind === "help");
}
let audio: AudioContext | null = null;
function tone(urgent: boolean) {
  try {
    audio ??= new AudioContext();
    const at = audio.currentTime;
    for (const [i, f] of (urgent ? [880, 660, 880] : [660, 880]).entries()) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = f; g.gain.setValueAtTime(0.0001, at + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.2, at + i * 0.18 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + i * 0.18 + 0.16);
      o.connect(g).connect(audio.destination); o.start(at + i * 0.18); o.stop(at + i * 0.18 + 0.17);
    }
  } catch { /* no audio on this device */ }
}

// ---------- Sign in and device settings ----------

function SignIn({ offline, onDone }: { offline: boolean; onDone: () => void }) {
  const w = ct();
  const [email, setEmail] = useState(""), [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(offline ? w.noServer : null), [busy, setBusy] = useState(false);
  return <form className="gc-stack comm-signin" onSubmit={async e => {
    e.preventDefault(); setBusy(true); setError(null);
    try { const s = await api.signIn(email.trim(), password); if (!s) setError(w.signInFailed); else onDone(); }
    catch { setError(w.noServer); }
    finally { setBusy(false); }
  }}>
    <p>{w.signInLead}</p>
    <label className="gc-field">{w.email}<input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)}/></label>
    <label className="gc-field">{w.password}<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)}/></label>
    {error && <p className="gc-field-error" role="alert">{error}</p>}
    <Button type="submit" className="primary" isDisabled={busy}>{w.signIn}</Button>
  </form>;
}

function Device({ session, onSignOut }: { session: api.Session; onSignOut: () => void }) {
  const w = ct();
  const [key, setKey] = useState<string | null>(null), [on, setOn] = useState(false), [failed, setFailed] = useState(false);
  const [sound, setSound] = useState(store().getItem("gc-comm-sound-v1") !== "0");
  useEffect(() => { void api.pushKey().then(setKey); void api.pushActive().then(setOn); }, []);
  return <div className="comm-device">
    {key && <label className="comm-check"><input type="checkbox" checked={on} onChange={async e => {
      setFailed(false);
      if (e.target.checked) { const ok = await api.enablePush(key).catch(() => false); setOn(ok); setFailed(!ok); }
      else { await api.disablePush(); setOn(false); }
    }}/>{w.device}</label>}
    {failed && <p className="gc-field-error" role="alert">{w.deviceFailed}</p>}
    <label className="comm-check"><input type="checkbox" checked={sound} onChange={e => { setSound(e.target.checked); store().setItem("gc-comm-sound-v1", e.target.checked ? "1" : "0"); }}/>{w.sound}</label>
    <p className="meta-line comm-account">{w.signedInAs(session.name)} · <Button className="link-button" onPress={onSignOut}>{w.signOut}</Button></p>
  </div>;
}

// ---------- Forms ----------

function People({ dir, selected, onChange, legend, exclude = [] }: { dir: DirectoryResponse; selected: string[]; onChange: (ids: string[]) => void; legend: string; exclude?: string[] }) {
  const w = ct();
  const list = dir.people.filter(p => !exclude.includes(p.id));
  const all = list.length > 0 && list.every(p => selected.includes(p.id));
  return <fieldset className="comm-people">
    <legend>{legend}</legend>
    {list.length > 3 && <label className="comm-check"><input type="checkbox" checked={all} onChange={e => onChange(e.target.checked ? list.map(p => p.id) : [])}/>{w.selectAll}</label>}
    {list.map(p => <label key={p.id} className="comm-check"><input type="checkbox" checked={selected.includes(p.id)}
      onChange={e => onChange(e.target.checked ? [...selected, p.id] : selected.filter(x => x !== p.id))}/>{p.name}</label>)}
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

function Compose({ mode, dir, seed, context, busy, acc, ws, onSend }: {
  mode: Exclude<Mode, null>; dir: DirectoryResponse; seed: HelpSeed | null; context: CommContext | null; busy: boolean; acc: string; ws: string;
  onSend: (cmd: CommCommand) => Promise<boolean>;
}) {
  const w = ct();
  const helpKey = `gc-comm-help-to-v1:${acc}:${ws}`;
  const initialTo = mode === "help" ? (seed?.to ?? JSON.parse(store().getItem(helpKey) ?? "[]") as string[]).filter(id => dir.people.some(p => p.id === id)) : [];
  const [to, setTo] = useState<string[]>(initialTo);
  const [text, setText] = useState("");
  const [important, setImportant] = useState(false);
  const [prompt, setPrompt] = useState<CheckPrompt>("ok");
  const [subject, setSubject] = useState<string>(dir.self.id);
  const [planPrompt, setPlanPrompt] = useState<PlanPrompt>("arrive_by");
  const [when, setWhen] = useState(localDefault());
  const [grace, setGrace] = useState<number>(LIMITS.graceMinutes.default);
  const [notify, setNotify] = useState(true);
  const [withContext, setWithContext] = useState(!!context);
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
    const ctx = withContext && context ? { label: context.label } : null;
    let cmd: CommCommand;
    if (mode === "plan") {
      if (!due || due.instant < Date.now() + 60_000) { setError(w.rejected.bad_time); return; }
      cmd = api.command({ record, action: "plan", prompt: planPrompt, subject: ref(subject), watchers: watcherIds.map(ref), due: { at: due.at, zone: due.zone },
        graceMinutes: grace, notifyWatchers: notify, context: ctx, location: withPlace && context?.location ? context.location : null });
    } else {
      if (!to.length) { setError(w.nobody); return; }
      if (mode === "message") {
        if (!text.trim()) { setError(w.rejected.invalid); return; }
        cmd = api.command({ record, action: "message", to: to.map(ref), text: text.trim(), important });
      } else if (mode === "check") cmd = api.command({ record, action: "check", to: to.map(ref), prompt });
      else {
        const location = withPlace && context?.location ? context.location : position && typeof position === "object" ? position.point : null;
        store().setItem(helpKey, JSON.stringify(to));
        cmd = api.command({ record, action: "help", to: to.map(ref), text: text.trim(), location, context: ctx });
      }
    }
    await onSend(cmd);
  };

  return <form className={`gc-stack comm-compose comm-compose-${mode}`} aria-labelledby="comm-head-title" onSubmit={e => { e.preventDefault(); void submit(); }}>
    {context && <label className="comm-check"><input type="checkbox" checked={withContext} onChange={e => setWithContext(e.target.checked)}/>{w.about(context.label)}</label>}
    {mode === "plan" ? <>
      <label className="gc-field">{w.whoChecksIn}<select value={subject} onChange={e => { setSubject(e.target.value); setTo(t => t.filter(x => x !== e.target.value)); }}>
        <option value={dir.self.id}>{w.me}</option>{dir.people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <div className="comm-row">
        <label className="gc-field">{w.kind}<select value={planPrompt} onChange={e => setPlanPrompt(e.target.value as PlanPrompt)}>
          <option value="arrive_by">{w.prompts.arrive_by}</option><option value="back_by">{w.prompts.back_by}</option></select></label>
        <label className="gc-field">{w.when}<input type="datetime-local" required value={when} onChange={e => setWhen(e.target.value)}/></label>
      </div>
      <People dir={dir} selected={to} onChange={setTo} legend={w.whoIsTold} exclude={[subject]}/>
      <p className="meta-line comm-consequence">{notify && toldIds.length && due ? w.consequence(names(toldIds), clock(due.instant + grace * 60_000)) : w.consequenceNone}</p>
      <details className="more-details"><summary className="more-details-summary">{w.moreChoices}</summary>
        <label className="gc-field">{w.grace}<select value={grace} onChange={e => setGrace(Number(e.target.value))}>
          {[0, 5, 15, 30, 60, 120].map(n => <option key={n} value={n}>{w.minutes(n)}</option>)}</select></label>
        <label className="comm-check"><input type="checkbox" checked={notify} onChange={e => setNotify(e.target.checked)}/>{w.notifyIfMissing}</label>
      </details>
    </> : <>
      <People dir={dir} selected={to} onChange={setTo} legend={w.to}/>
      {mode === "message" && <>
        <label className="gc-field">{w.message}<textarea required maxLength={LIMITS.textMax} rows={3} value={text} onChange={e => setText(e.target.value)}/></label>
        <label className="comm-check"><input type="checkbox" checked={important} onChange={e => setImportant(e.target.checked)}/>{w.important}</label>
      </>}
      {mode === "check" && <fieldset className="comm-people"><legend>{w.question}</legend>
        {(["ok", "arrived", "checkin", "need_help"] as const).map(p => <label key={p} className="comm-check"><input type="radio" name="comm-prompt" checked={prompt === p} onChange={() => setPrompt(p)}/>{w.prompts[p]}</label>)}
      </fieldset>}
      {mode === "help" && <>
        <label className="gc-field">{w.helpNote}<textarea maxLength={LIMITS.textMax} rows={2} value={text} onChange={e => setText(e.target.value)}/></label>
        {context?.location ? <label className="comm-check"><input type="checkbox" checked={withPlace} onChange={e => setWithPlace(e.target.checked)}/>{w.showOnMap}: {context.label}</label>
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
    <div className="comm-row">
      <Button type="submit" className={mode === "help" ? "comm-help-send" : "primary"} isDisabled={busy || position === "finding"}>{mode === "plan" ? w.arrangeSend : mode === "help" ? w.sendHelp : w.send}</Button>
    </div>
  </form>;
}

// ---------- Cards ----------

function clock(instant: number): string {
  const lang = getLanguage() === "en" ? "en-GB" : "nb-NO";
  const d = new Date(instant), now = new Date();
  const day = new Date(d); day.setHours(0, 0, 0, 0);
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const diff = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  const time = d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
  const w = ct();
  if (diff === 0) return time;
  if (diff === 1) return `${w.tomorrow} ${time}`;
  return `${d.toLocaleDateString(lang, { day: "numeric", month: "short" })} ${time}`;
}

function Card({ v, busy, act, onHelp, onShowOnMap }: {
  v: RecordView; busy: boolean; act: (body: Record<string, unknown> & { action: CommCommand["action"] }, ok?: string) => Promise<boolean>;
  onHelp: () => void; onShowOnMap: (p: Point) => void;
}) {
  const w = ct();
  const closed = v.phase === "closed";
  const sent = clock(Date.parse(v.createdAt));
  const place = v.location && <Button className="link-button" onPress={() => onShowOnMap(v.location as Point)}>{w.showOnMap}</Button>;
  const ctx = v.context && <p className="meta-line">{w.about(v.context.label)}</p>;
  const outcome = closed && v.outcome && <p className="comm-state">{w.outcomes[v.outcome]}</p>;
  let body: ReactNode = null, cls = "";

  if (v.kind === "message") {
    cls = v.important ? "important" : "";
    body = <>
      <p className="comm-title">{v.mine ? w.toNames(v.audience.map(a => a.name).join(", ")) : v.from.name}{v.important && <span className="comm-tag">{w.important}</span>}</p>
      <p className="comm-text">{v.text}</p>
      {v.important && v.unseen && <div className="comm-row"><Button className="primary" isDisabled={busy} onPress={() => void act({ action: "seen" })}>{w.seen}</Button></div>}
    </>;
  } else if (v.kind === "help") {
    cls = closed ? "" : "help";
    const offers = v.parties.filter(p => p.offer === "offered");
    const mine = v.parties.find(p => !v.mine && p.role === "recipient");
    body = <>
      <p className="comm-title">{v.mine ? w.youAskedHelp : w.needsHelp(v.from.name)}</p>
      {v.text && <p className="comm-text">{v.text}</p>}
      {ctx}{place}
      {v.helper && <p className="comm-state">{!v.mine && mine?.id === v.helper.id ? w.agreedWithYou : w.helping(v.helper.name)}</p>}
      {v.mine && !closed && <ul className="comm-parties">{v.parties.map(p => <li key={p.id}>
        <span>{p.name}</span><span className="meta-line">{p.offer === "offered" ? w.canHelp : p.seenAt ? w.seen : ""}</span>
        {p.offer === "offered" && v.helper?.id !== p.id && <Button isDisabled={busy} onPress={() => void act({ action: "confirm", helper: p.id })}>{w.choose}</Button>}
      </li>)}</ul>}
      {outcome}
      {!closed && (v.mine
        ? <div className="comm-row"><Button className="primary" isDisabled={busy} onPress={() => void act({ action: "resolve" })}>{w.done}</Button><Button isDisabled={busy} onPress={() => void act({ action: "cancel" })}>{w.cancelRequest}</Button></div>
        : mine?.offer === "offered"
          ? <div className="comm-row"><span className="comm-state">{w.offerSent}</span><Button isDisabled={busy} onPress={() => void act({ action: "withdraw_offer" })}>{w.withdrawOffer}</Button></div>
          : <div className="comm-row"><Button className="primary" isDisabled={busy} onPress={() => void act({ action: "offer" }, w.offerSent)}>{w.iCanHelp}</Button>
            {!mine?.seenAt && <Button isDisabled={busy} onPress={() => void act({ action: "seen" })}>{w.seen}</Button>}</div>)}
      {v.mine && closed && v.outcome === "aged" && <div className="comm-row"><Button isDisabled={busy} onPress={() => void act({ action: "resolve" })}>{w.done}</Button></div>}
    </>;
  } else if (v.kind === "check") {
    const mine = v.parties.find(p => !v.mine && p.role === "recipient");
    const q = w.prompts[v.prompt!];
    body = <>
      <p className="comm-title">{v.mine ? q : `${v.from.name}: ${q}`}</p>
      {v.mine ? <ul className="comm-parties">{v.parties.map(p => <li key={p.id}><span>{p.name}</span><span className={p.answer === "need_help" ? "comm-answer urgent" : "comm-answer"}>{p.answer ? answerText(v, p.answer) : w.waiting}</span></li>)}</ul>
        : <Answers v={v} mine={mine?.answer ?? null} busy={busy || closed} act={act} onHelp={onHelp}/>}
      {outcome}
      {v.mine && !closed && <div className="comm-row"><Button isDisabled={busy} onPress={() => void act({ action: "resolve" })}>{w.end}</Button></div>}
    </>;
  } else {
    body = <Plan v={v} busy={busy} act={act} onHelp={onHelp} outcome={outcome} ctx={ctx} place={place}/>;
    cls = v.needsAction && (v.phase === "due" || v.phase === "overdue") ? "due" : "";
  }
  return <article className={`comm-card ${cls}`.trim()} data-comm-kind={v.kind} data-comm-id={v.id}>
    {body}
    <p className="meta-line comm-time">{v.mine || v.kind === "plan" ? sent : `${w.from(v.from.name)} · ${sent}`}{v.unseen && !closed ? " ●" : ""}</p>
  </article>;
}

function answerText(v: RecordView, a: Answer): string {
  const w = ct();
  return v.prompt === "need_help" && a === "need_help" ? w.answerHelpYes : w.answers[a];
}

function Answers({ v, mine, busy, act, onHelp }: { v: RecordView; mine: Answer | null; busy: boolean; act: (b: { action: "answer"; answer: Answer }, ok?: string) => Promise<boolean>; onHelp: () => void }) {
  const w = ct();
  const [changing, setChanging] = useState(false);
  const options = allowedAnswers(v.prompt!);
  if (mine && !changing) return <>
    <p className={mine === "need_help" ? "comm-answer urgent" : "comm-answer"}>{w.youAnswered(answerText(v, mine))}</p>
    {mine === "need_help" && <div className="comm-row"><Button className="comm-help-send" onPress={onHelp}>{w.askHelp}</Button></div>}
    {v.phase !== "closed" && <div className="comm-row"><Button isDisabled={busy} onPress={() => setChanging(true)}>{w.changeAnswer}</Button></div>}
  </>;
  return <div className="comm-answers">
    {options.map((a, i) => <Button key={a} className={i === 0 ? "primary" : a === "need_help" ? "comm-help-answer" : ""} isDisabled={busy}
      onPress={async () => { if (await act({ action: "answer", answer: a }, w.answered)) setChanging(false); }}>{answerText(v, a)}</Button>)}
  </div>;
}

function Plan({ v, busy, act, onHelp, outcome, ctx, place }: {
  v: RecordView; busy: boolean; act: (b: Record<string, unknown> & { action: CommCommand["action"] }, ok?: string) => Promise<boolean>;
  onHelp: () => void; outcome: ReactNode; ctx: ReactNode; place: ReactNode;
}) {
  const w = ct();
  const [moving, setMoving] = useState(false);
  const [when, setWhen] = useState(() => v.due?.at.slice(0, 16) ?? localDefault());
  const [error, setError] = useState<string | null>(null);
  const subject = v.parties.find(p => p.role === "subject") ?? null;
  const closed = v.phase === "closed";
  const dueText = v.dueAt ? `${w.prompts[v.prompt!]} ${clock(Date.parse(v.dueAt))}` : "";
  const watchers = v.parties.filter(p => p.role === "watcher");
  const iAmSubject = v.myRole === "subject";
  const state = v.phase === "due" ? w.timeToCheckIn : v.phase === "overdue" ? w.noReplyYet : null;

  if (v.myRole === "invited") return <>
    <p className="comm-title">{w.wantsYouInformed(v.from.name)}</p>
    <p className="comm-text">{dueText}</p>
    {v.notifyWatchers && <p className="meta-line">{w.youAreTold}</p>}
    <div className="comm-row"><Button className="primary" isDisabled={busy} onPress={() => void act({ action: "accept" })}>{w.accept}</Button><Button isDisabled={busy} onPress={() => void act({ action: "decline" })}>{w.decline}</Button></div>
  </>;
  if (iAmSubject && v.phase === "proposed") return <>
    <p className="comm-title">{w.asksYouToCheckIn(v.from.name)}</p>
    <p className="comm-text">{dueText}</p>{ctx}
    <div className="comm-row"><Button className="primary" isDisabled={busy} onPress={() => void act({ action: "accept" })}>{w.accept}</Button><Button isDisabled={busy} onPress={() => void act({ action: "decline" })}>{w.decline}</Button></div>
  </>;
  const extend = async () => {
    setError(null);
    const z = zoned(when);
    if (!z || z.instant < Date.now() + 60_000) { setError(w.rejected.bad_time); return; }
    if (await act({ action: "extend", due: { at: z.at, zone: z.zone }, scheduleRev: v.scheduleRev })) setMoving(false);
  };
  return <>
    <p className="comm-title">{iAmSubject ? dueText : `${subject?.name ?? ""}: ${dueText}`}</p>
    {state && !closed && <p className={`comm-state${v.phase === "overdue" ? " urgent" : ""}`}>{state}</p>}
    {ctx}{place}
    {subject?.answer && !iAmSubject && <p className={subject.answer === "need_help" ? "comm-answer urgent" : "comm-answer"}>{w.answers[subject.answer]}</p>}
    {v.followUp && <p className="meta-line">{w.followingUp(v.followUp.name)}</p>}
    {iAmSubject && !closed && <>
      {subject?.answer && !moving && <p className={subject.answer === "need_help" ? "comm-answer urgent" : "comm-answer"}>{w.youAnswered(w.answers[subject.answer])}</p>}
      {moving ? <div className="comm-row comm-move">
        <label className="gc-field">{w.changeTime}<input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)}/></label>
        <Button className="primary" isDisabled={busy} onPress={() => void extend()}>{w.save}</Button>
        <CloseButton onPress={() => setMoving(false)}/>
      </div> : <div className="comm-answers">
        {allowedAnswers(v.prompt!).map((a, i) => <Button key={a} className={i === 0 ? "primary" : a === "need_help" ? "comm-help-answer" : ""} isDisabled={busy}
          onPress={async () => { if (await act({ action: "answer", answer: a }, w.answered) && a === "delayed") setMoving(true); }}>{w.answers[a]}</Button>)}
        <Button isDisabled={busy} onPress={() => setMoving(true)}>{w.changeTime}</Button>
      </div>}
      {subject?.answer === "need_help" && <div className="comm-row"><Button className="comm-help-send" onPress={onHelp}>{w.askHelp}</Button></div>}
      {error && <p className="gc-field-error" role="alert">{error}</p>}
    </>}
    {watchers.length > 0 && (iAmSubject || v.mine) && <p className="meta-line">{w.watchers}: {watchers.map(p => p.name + (p.consent === "invited" ? ` (${w.invitedState.toLowerCase()})` : p.consent === "declined" || p.consent === "left" ? ` (${w.declinedState.toLowerCase()})` : "")).join(", ")}</p>}
    {outcome}
    {!closed && !iAmSubject && v.phase === "overdue" && !v.followUp && <div className="comm-row"><Button className="primary" isDisabled={busy} onPress={() => void act({ action: "follow_up" })}>{w.followUp}</Button></div>}
    {!closed && <div className="comm-row comm-secondary">
      {(iAmSubject || v.mine) && <Button isDisabled={busy} onPress={() => void act({ action: "cancel" })}>{w.cancelRequest}</Button>}
      {v.myRole === "watcher" && !v.mine && <Button isDisabled={busy} onPress={() => void act({ action: "leave" })}>{w.leave}</Button>}
    </div>}
  </>;
}

export const useCommRequest = () => {
  const [request, setRequest] = useState<{ mode: Exclude<Mode, null>; context: CommContext | null; nonce: number } | null>(null);
  const open = useCallback((mode: Exclude<Mode, null>, context: CommContext | null) => setRequest({ mode, context, nonce: Date.now() }), []);
  return useMemo(() => ({ request, open }), [request, open]);
};
