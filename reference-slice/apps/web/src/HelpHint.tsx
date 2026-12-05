import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { t } from "./i18n.ts";

// Whether the last input was a key rather than a pointer. Browsers decide `:focus-visible` for focus
// moved by the app itself (a dialog placing focus) with their own rules, and WebKit's differ from
// Chromium's; this keeps "show the hint when reached by keyboard" the same everywhere.
let keyboardLast = false;
if (typeof document !== "undefined") {
  document.addEventListener("keydown", event => { if (!event.metaKey && !event.ctrlKey && !event.altKey) keyboardLast = true; }, true);
  document.addEventListener("pointerdown", () => { keyboardLast = false; }, true);
}

export function HelpHint({ label, text, children }: { label: string; text: string; children?: ReactNode }) {
  const id = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const pinned = useRef(false);
  const keyboardFocus = useRef(false);
  const [open, setOpen] = useState(false);

  function cancelDismissal() {
    window.clearTimeout(timer.current);
  }

  function show() {
    cancelDismissal();
    setOpen(true);
  }

  function close() {
    cancelDismissal();
    pinned.current = false;
    setOpen(false);
  }

  function leave() {
    cancelDismissal();
    if (!pinned.current && !keyboardFocus.current) timer.current = window.setTimeout(close, 160);
  }

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;

    function outside(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Node && !anchor.current?.contains(target) && !bubble.current?.contains(target)) close();
    }

    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close();
    }

    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const button = anchor.current;
    const tooltip = bubble.current;
    if (!button || !tooltip) return;
    const viewport = window.visualViewport;

    function place() {
      if (!button || !tooltip) return;
      const rect = button.getBoundingClientRect();
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? innerWidth;
      const height = viewport?.height ?? innerHeight;
      const margin = 8;
      const gap = 4;
      const right = left + width;
      const bottom = top + height;
      const below = Math.max(0, bottom - rect.bottom - gap - margin);
      const above = Math.max(0, rect.top - top - gap - margin);
      tooltip.style.maxWidth = Math.max(0, Math.min(304, width - margin * 2)) + "px";
      tooltip.style.maxHeight = "none";
      const naturalHeight = tooltip.getBoundingClientRect().height;
      const placeBelow = naturalHeight <= below || below >= above;
      tooltip.style.maxHeight = (placeBelow ? below : above) + "px";
      const size = tooltip.getBoundingClientRect();
      tooltip.style.left = Math.max(left + margin, Math.min(rect.right - size.width, right - size.width - margin)) + "px";
      tooltip.style.top = (placeBelow ? rect.bottom + gap : rect.top - size.height - gap) + "px";
      tooltip.style.visibility = "visible";
    }

    // Close when the anchor scrolls out of view, not on a first report that it is out of view: WebKit can
    // reveal a focused element a frame after focus, so the first entry may predate that scroll.
    let seen = false;
    const observer = new IntersectionObserver(entries => {
      const visible = entries[entries.length - 1]?.isIntersecting ?? false;
      if (visible) seen = true;
      else if (seen) close();
    });
    observer.observe(button);
    place();
    window.addEventListener("resize", place);
    document.addEventListener("scroll", place, true);
    viewport?.addEventListener("resize", place);
    viewport?.addEventListener("scroll", place);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      document.removeEventListener("scroll", place, true);
      viewport?.removeEventListener("resize", place);
      viewport?.removeEventListener("scroll", place);
    };
  }, [open, text]);

  const host = anchor.current?.closest("dialog, .react-aria-Popover") ?? document.body;
  return <div className={children ? "help-line" : "help-line help-alone"}>
    {children}
    <button type="button" ref={anchor} className="help-trigger" aria-label={t.helpAbout(label)}
      aria-expanded={open} aria-describedby={open ? id : undefined}
      // Move, not enter: a dialog opening under a resting cursor must not pop its hints open.
      onPointerMove={event => { if (event.pointerType === "mouse" && !open) show(); }}
      onPointerLeave={leave}
      onFocus={event => {
        keyboardFocus.current = keyboardLast || event.currentTarget.matches(":focus-visible");
        if (keyboardFocus.current) show();
      }}
      onBlur={() => { keyboardFocus.current = false; close(); }}
      onClick={() => {
        if (pinned.current) close();
        else { pinned.current = true; show(); }
      }}><span aria-hidden="true">i</span></button>
    {open && createPortal(<span ref={bubble} id={id} role="tooltip" className="help-bubble"
      onPointerEnter={cancelDismissal} onPointerLeave={leave}>{text}</span>, host)}
  </div>;
}
