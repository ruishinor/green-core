// Keep the editable draft until its asynchronous IndexedDB write is acknowledged.
// A rejected write must not reset the visible value or be described as saved.
// This covers the mounted field; durable recovery across reload/close is a separate gate.
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { TextField, Label, Input, TextArea, Button } from "react-aria-components";
import { readDrafts, writeDraft, removeMatchingDraft, matchesDraftScope, type JournalEntry } from "./draft-journal.ts";
import { CopyContent } from "./CopyContent.tsx";
import { t } from "./i18n.ts";

export type DraftFieldHandle = { flush: () => Promise<boolean> };

export function DraftField(props: { saveRef?: Ref<DraftFieldHandle>; journalScope?: string; label: string; value: string; onCommit: (v: string) => Promise<void>; multiline?: boolean; placeholder?: string; delayMs?: number; manualSave?: boolean; inputType?: "datetime-local"; hint?: string; copyable?: boolean; maxLength?: number }) {
  const { journalScope, label, value, onCommit, multiline, placeholder, delayMs = 400, manualSave = false, inputType, hint } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(value);
  const [failed, setFailed] = useState(false);
  const [recoverable, setRecoverable] = useState<JournalEntry[]>([]);
  const [journalFailed, setJournalFailed] = useState(false);
  const [unreadableDrafts, setUnreadableDrafts] = useState(false);
  const journalId = useRef<string | null>(null);
  const journalEntry = useRef<JournalEntry | null>(null);
  const recoveredEntry = useRef<JournalEntry | null>(null);
  const draftRef = useRef(value);
  const dirty = useRef(false);
  const writing = useRef(false);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  const refreshRecovery = useCallback(() => {
    if (!journalScope) return;
    try {
      let unreadable = false;
      const entries = readDrafts(localStorage, journalScope, () => { unreadable = true; });
      setRecoverable(entries.filter(entry => entry.key !== journalEntry.current?.key));
      setUnreadableDrafts(unreadable);
    } catch { setJournalFailed(true); }
  }, [journalScope]);
  useEffect(() => {
    refreshRecovery();
    if (!journalScope) return;
    // Only refresh the recovery choices; never apply another tab's draft automatically.
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || matchesDraftScope(event.key, journalScope)) refreshRecovery();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [journalScope, refreshRecovery]);

  const journal = (v: string) => {
    if (!journalScope) return;
    try {
      journalId.current ??= crypto.randomUUID();
      journalEntry.current = writeDraft(localStorage, journalScope, journalId.current, v);
      setJournalFailed(false);
    } catch { setJournalFailed(true); }
  };

  // Do not overwrite newer keystrokes with a previous write's React update.
  useEffect(() => { if (!dirty.current && !writing.current) { setDraft(value); draftRef.current = value; } }, [value]);

  const flush = useCallback((): Promise<boolean> => {
    clearTimeout(timer.current);
    // Explicit save, blur, timers and teardown all share the same acknowledgement.
    if (inFlight.current) return inFlight.current;
    if (inputType && inputRef.current?.validity.badInput) { if (mounted.current) setFailed(true); return Promise.resolve(false); }
    if (!dirty.current) return Promise.resolve(true);
    const drain = async () => {
      while (dirty.current) {
        const submitted = draftRef.current;
        const submittedJournal = journalEntry.current;
        const recovered = recoveredEntry.current;
        writing.current = true;
        try {
          await commitRef.current(submitted);
          if (mounted.current) setFailed(false);
          dirty.current = draftRef.current !== submitted;
          try {
            if (submittedJournal?.value === submitted) removeMatchingDraft(localStorage, submittedJournal);
            if (recovered?.value === submitted) {
              removeMatchingDraft(localStorage, recovered);
              if (mounted.current) refreshRecovery();
              if (recoveredEntry.current === recovered) recoveredEntry.current = null;
            }
          } catch { if (mounted.current) setJournalFailed(true); }
        } catch {
          dirty.current = true;
          if (mounted.current) setFailed(true);
          return false;
        } finally { writing.current = false; }
      }
      return true;
    };
    const result = drain().finally(() => { inFlight.current = null; });
    inFlight.current = result;
    return result;
  }, [refreshRecovery, inputType]);
  useImperativeHandle(props.saveRef, () => ({ flush }), [flush]);

  useEffect(() => {
    mounted.current = true;
    const onHide = () => { if (!manualSave && document.visibilityState === "hidden") void flush(); };
    const onPageHide = () => { if (!manualSave) void flush(); };
    document.addEventListener("visibilitychange", onHide);
    addEventListener("pagehide", onPageHide);
    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", onHide);
      removeEventListener("pagehide", onPageHide);
      if (!manualSave) void flush();
    };
  }, [flush, manualSave]);

  return (
    <>
      <div className={props.copyable?"copy-field-row":undefined}><TextField value={draft} onBlur={() => { if (!manualSave) void flush(); }}
        onChange={(v) => { setDraft(v); draftRef.current = v; dirty.current = true; journal(v); clearTimeout(timer.current); if (!manualSave) timer.current = setTimeout(() => { void flush(); }, delayMs); }}>
        <Label>{label}</Label>{multiline ? <TextArea rows={3} maxLength={props.maxLength} /> : <Input maxLength={props.maxLength} ref={inputRef} type={inputType ?? "text"} placeholder={placeholder} step={inputType ? 60 : undefined} />}
        {hint && <p>{hint}</p>}
      </TextField>{props.copyable&&<CopyContent value={draft} label={label}/>}</div>
      {journalFailed && <p role="status">{t.draftJournalFailed}</p>}
      {unreadableDrafts && <p role="status">{t.draftRecoveryUnreadable}</p>}
      {recoverable.map(entry => <details key={entry.key}>
        <summary>{t.draftRecovery(label)}</summary>
        <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{entry.value}</p>
        <p>{t.draftRecoveryDisclosure}</p>
        <Button isDisabled={dirty.current || writing.current} onPress={() => {
          try {
            // Re-read before applying: another tab may have changed/acknowledged this entry.
            if (localStorage.getItem(entry.key) !== entry.raw) { refreshRecovery(); return; }
          } catch { setJournalFailed(true); return; }
          recoveredEntry.current = entry; setDraft(entry.value); draftRef.current = entry.value; dirty.current = true; journal(entry.value); void flush();
        }}>{t.draftRecoveryApply}</Button>
        <Button onPress={() => {
          try { removeMatchingDraft(localStorage, entry); refreshRecovery(); }
          catch { setJournalFailed(true); }
        }}>{t.draftRecoveryDiscard}</Button>
      </details>)}
      {failed && <div><p role="alert">{t.draftSaveFailed(label)}</p><Button onPress={() => { void flush(); }}>{t.draftRetry(label)}</Button></div>}
    </>
  );
}
