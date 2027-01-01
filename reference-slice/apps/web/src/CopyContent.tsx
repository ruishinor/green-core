import { ActionButton } from "./ui/ActionButton.tsx";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "./i18n.ts";
import { announce } from "./ui/announce.tsx";
import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";

/** Clipboard actions and transfers share the icon, never the destination or write path. */
export function CopyButton({ name, onPress, disabled, copied, primary }: {
  name: string; onPress: () => void; disabled?: boolean; copied?: boolean; primary?: boolean;
}) {
  return <ActionButton icon={copied ? "copied" : "copy"} label={name}
    className={primary ? "copy-action primary" : "copy-action"} isDisabled={disabled} onPress={onPress}/>;
}

// The card can show only an excerpt. Let manual copy reach the original text too.
function ManualCopy({ value, label, close }: { value: string; label: string; close: () => void }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const backdrop = useBackdropClose(() => dialog.current?.close());
  useEffect(() => {
    dialog.current?.showModal();
    text.current?.focus();
    text.current?.select();
  }, []);
  return createPortal(<dialog ref={dialog} className="archive-dialog manual-copy" aria-labelledby={id} onClose={close} {...backdrop}>
    <DialogHead id={id} title={t.copyField(label)} onClose={() => dialog.current?.close()}/>
    <p role="alert">{t.contentCopyFailed}</p>
    <textarea ref={text} readOnly aria-label={label} rows={4} value={value}/>
  </dialog>, document.body);
}

export function CopyContent({ value, label }: { value: string; label: string }) {
  const latest = useRef(value);
  latest.current = value;
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => { setState("idle"); }, [value]);
  useEffect(() => {
    if (state !== "copied") return;
    const timer = window.setTimeout(() => setState("idle"), 2500);
    return () => window.clearTimeout(timer);
  }, [state]);
  if (!value.trim()) return null;
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      if (latest.current === value) { setState("copied"); announce(t.contentCopied); }
    } catch {
      if (latest.current === value) setState("failed");
    }
  }
  return <span className="copy-content">
    <CopyButton name={t.copyField(label)} copied={state === "copied"} onPress={() => void copy()}/>
    {state === "failed" && <ManualCopy value={value} label={label} close={() => setState("idle")}/>}
  </span>;
}
