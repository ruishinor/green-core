// Keep the editable draft until its asynchronous IndexedDB write is acknowledged.
// A rejected write must not reset the visible value or be described as saved.
// This covers the mounted field; durable recovery across reload/close is a separate gate.
import { useCallback, useEffect, useRef, useState } from "react";
import { TextField, Label, Input, TextArea, Button } from "react-aria-components";
import { t } from "./i18n.ts";

export function DraftField(props: { label: string; value: string; onCommit: (v: string) => Promise<void>; multiline?: boolean; placeholder?: string; delayMs?: number }) {
  const { label, value, onCommit, multiline, placeholder, delayMs = 400 } = props;
  const [draft, setDraft] = useState(value);
  const [failed, setFailed] = useState(false);
  const draftRef = useRef(value);
  const dirty = useRef(false);
  const writing = useRef(false);
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  // Do not overwrite newer keystrokes with a previous write's React update.
  useEffect(() => { if (!dirty.current && !writing.current) { setDraft(value); draftRef.current = value; } }, [value]);

  const flush = useCallback(async function flushDraft(): Promise<void> {
    clearTimeout(timer.current);
    if (!dirty.current || writing.current) return;
    const submitted = draftRef.current;
    writing.current = true;
    try {
      await commitRef.current(submitted);
      if (mounted.current) setFailed(false);
      dirty.current = draftRef.current !== submitted;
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
  }, []);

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
        onChange={(v) => { setDraft(v); draftRef.current = v; dirty.current = true; clearTimeout(timer.current); timer.current = setTimeout(() => { void flush(); }, delayMs); }}>
        <Label>{label}</Label>{multiline ? <TextArea rows={3} /> : <Input placeholder={placeholder} />}
      </TextField>
      {failed && <div><p role="alert">{t.draftSaveFailed(label)}</p><Button onPress={() => { void flush(); }}>{t.draftRetry(label)}</Button></div>}
    </>
  );
}
