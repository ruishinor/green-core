// Keep the editable draft until its asynchronous IndexedDB write is acknowledged.
// A rejected write must not reset the visible value or be described as saved.
// This covers the mounted field; durable recovery across reload/close is a separate gate.
import { useCallback, useEffect, useRef, useState } from "react";
import { TextField, Label, Input, TextArea, Button } from "react-aria-components";
import { readDrafts, writeDraft, removeMatchingDraft, type JournalEntry } from "./draft-journal.ts";
import { t } from "./i18n.ts";

export function DraftField(props: { journalScope?: string; label: string; value: string; onCommit: (v: string) => Promise<void>; multiline?: boolean; placeholder?: string; delayMs?: number }) {
  const { journalScope, label, value, onCommit, multiline, placeholder, delayMs = 400 } = props;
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
  useEffect(() => { refreshRecovery(); }, [refreshRecovery]);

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

  const flush = useCallback(async function flushDraft(): Promise<void> {
    clearTimeout(timer.current);
    if (!dirty.current || writing.current) return;
    const submitted = draftRef.current;
    const submittedJournal = journalEntry.current;
    const recovered = recoveredEntry.current;
    writing.current = true;
    try {
      await commitRef.current(submitted);
      if (mounted.current) setFailed(false);
      dirty.current = draftRef.current !== submitted;
      // Only clear the exact journal version acknowledged by the repository.
      // A newer edit made during the write remains independently recoverable.
      try {
        if (submittedJournal?.value === submitted) removeMatchingDraft(localStorage, submittedJournal);
        if (recovered?.value === submitted) {
          removeMatchingDraft(localStorage, recovered);
          // Another tab may have replaced the recovered journal while saving.
          // Re-read rather than hiding a newer entry with the same key.
          if (mounted.current) refreshRecovery();
          if (recoveredEntry.current === recovered) recoveredEntry.current = null;
        }
      } catch { if (mounted.current) setJournalFailed(true); }
    } catch {
      // Keep the draft dirty. Retry explicitly or after another edit, not in a tight loop.
      dirty.current = true;
      if (mounted.current) setFailed(true);
      return;
    } finally {
      writing.current = false;
    }
    // A newer value arrived during the previous write; persist it in order.
    if (dirty.current) await flushDraft();
  }, [refreshRecovery]);

  useEffect(() => {
    mounted.current = true;
    const onHide = () => { if (document.visibilityState === "hidden") void flush(); };
    const onPageHide = () => { void flush(); };
    document.addEventListener("visibilitychange", onHide);
    addEventListener("pagehide", onPageHide);
    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", onHide);
      removeEventListener("pagehide", onPageHide);
      void flush();
    };
  }, [flush]);

  return (
    <>
      <TextField value={draft} aria-label={label} onBlur={() => { void flush(); }}
        onChange={(v) => { setDraft(v); draftRef.current = v; dirty.current = true; journal(v); clearTimeout(timer.current); timer.current = setTimeout(() => { void flush(); }, delayMs); }}>
        <Label>{label}</Label>{multiline ? <TextArea rows={3} /> : <Input placeholder={placeholder} />}
      </TextField>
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
