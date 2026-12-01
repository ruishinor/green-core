// A text field that never loses keystrokes.
//
// Bug found by the keyboard E2E test: binding <TextField value> straight to the stored item meant
// every keystroke started an async IndexedDB write; React re-rendered with the *previous* stored
// value before the write resolved, so fast typing dropped characters ("Samlingspunkt)" instead of
// "Samlingspunkt (sjekket)"). The fix: the field owns a local draft; storage is updated after a
// short pause, and immediately on blur, unmount (closing the sheet) and page hide (app switch).
import { useCallback, useEffect, useRef, useState } from "react";
import { TextField, Label, Input, TextArea } from "react-aria-components";

export function DraftField(props: { label: string; value: string; onCommit: (v: string) => void; multiline?: boolean; placeholder?: string; delayMs?: number }) {
  const { label, value, onCommit, multiline, placeholder, delayMs = 400 } = props;
  const [draft, setDraft] = useState(value);
  const draftRef = useRef(value);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  // Accept outside changes (sync from another device) only when the user is not mid-edit.
  useEffect(() => { if (!dirty.current) { setDraft(value); draftRef.current = value; } }, [value]);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    if (!dirty.current) return;
    dirty.current = false;
    commitRef.current(draftRef.current);
  }, []);

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onHide);
    addEventListener("pagehide", flush);
    return () => { document.removeEventListener("visibilitychange", onHide); removeEventListener("pagehide", flush); flush(); };
  }, [flush]);

  return (
    <TextField value={draft} aria-label={label} onBlur={flush}
      onChange={(v) => { setDraft(v); draftRef.current = v; dirty.current = true; clearTimeout(timer.current); timer.current = setTimeout(flush, delayMs); }}>
      <Label>{label}</Label>{multiline ? <TextArea rows={3} /> : <Input placeholder={placeholder} />}
    </TextField>
  );
}
