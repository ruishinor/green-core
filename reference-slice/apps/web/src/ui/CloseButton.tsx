// One way to close any window, sheet or card: a small square × in the top-right corner
// (owner feedback, 4 Dec 2026). The accessible name stays "Lukk"/"Close".
import { useRef, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Button } from "react-aria-components";
import { t } from "../i18n.ts";

export function CloseButton({ onPress, isDisabled, className = "" }: { onPress: () => void; isDisabled?: boolean; className?: string }) {
  return <Button className={`close-x ${className}`.trim()} aria-label={t.close} data-tip={t.close} isDisabled={isDisabled} onPress={onPress}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
  </Button>;
}

export function EditButton({ onPress, label, isDisabled, className = "" }: { onPress: () => void; label?: string; isDisabled?: boolean; className?: string }) {
  return <Button className={`edit-pencil ${className}`.trim()} aria-label={label ?? t.edit} data-tip={t.edit} isDisabled={isDisabled} onPress={onPress}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>
  </Button>;
}

/** Heading row of a dialog: title on the left, × on the right. Stays visible while the dialog scrolls. */
export function DialogHead({ id, title, onClose, isDisabled, children }: { id: string; title: ReactNode; onClose: () => void; isDisabled?: boolean; children?: ReactNode }) {
  // The × comes first in focus order, so opening a dialog never pops a tooltip open; CSS shows it last.
  return <div className="dialog-head"><CloseButton onPress={onClose} isDisabled={isDisabled}/><h2 id={id}>{title}</h2>{children}</div>;
}

/** Close a native modal <dialog> when a press starts and ends on its backdrop, like Escape. */
export function useBackdropClose(close: () => void, canClose: () => boolean = () => true) {
  const down = useRef(false);
  const outside = (e: { target: EventTarget; currentTarget: HTMLElement; clientX: number; clientY: number }) => {
    const b = e.currentTarget.getBoundingClientRect();
    return e.target === e.currentTarget && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom);
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLDialogElement>) => { down.current = outside(e); },
    onClick: (e: MouseEvent<HTMLDialogElement>) => { if (down.current && outside(e) && canClose()) close(); down.current = false; },
  };
}
