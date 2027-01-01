// C-15 Perspective tabs (handbook Part 3, owner decision O-2).
// Tab semantics (tablist / tab / aria-selected) inside the existing navigation
// landmark. Phones show it as one bottom bar with five icon tabs; desktop as a
// top row. Activation is manual (Enter or Space), because leaving a perspective
// may first ask about unsaved changes (N-5, N-7). Arrow keys move between tabs.
import { useRef, type KeyboardEvent } from "react";

export type Perspective = "map" | "list" | "plan" | "brief" | "library";
export const PERSPECTIVE_ORDER: readonly Perspective[] = ["map", "list", "plan", "brief", "library"];

// Every silhouette shares a 24 × 24 grid and the same optical centre.
// The solid bullets are real circles, not zero-length segments.
const ICONS: Record<Perspective, React.ReactNode> = {
  map: <path d="M2 5.5 8.5 3l7 2.5L22 3v15.5L15.5 21l-7-2.5L2 21ZM8.5 3v15.5M15.5 5.5V21"/>,
  list: <><path d="M9 5h12M9 12h12M9 19h12"/>
    <g fill="currentColor" stroke="none"><circle cx="4" cy="5" r="1.6"/><circle cx="4" cy="12" r="1.6"/><circle cx="4" cy="19" r="1.6"/></g></>,
  plan: <><rect x="8" y="2" width="8" height="5" rx="1.5"/><path d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M8.5 14l2.5 2.5 5-5"/></>,
  brief: <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M10 9v12M14 13h3M14 17h3"/></>,
  library: <><rect x="2" y="6.5" width="20" height="14" rx="2.5"/><path d="M8 6.5V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1.5M2 12.5h20M8 11v3M16 11v3"/></>,
};

// Where a label may break when it does not fit (narrow screen, enlarged text): at a syllable, with a
// hyphen, instead of being cut off. Soft hyphens are left out of the accessible name.
const BREAKS: Record<string, string> = { Oversikt: "Over\u00adsikt", Ressurser: "Res\u00adsur\u00adser", Overview: "Over\u00adview", Resources: "Re\u00adsour\u00adces" };

export function PerspectiveTabs({ label, view, labels, disabled, onSelect }: {
  label: string; view: Perspective; labels: Record<Perspective, string>; disabled: boolean;
  onSelect: (view: Perspective) => void;
}) {
  const refs = useRef<Partial<Record<Perspective, HTMLButtonElement | null>>>({});
  const move = (event: KeyboardEvent<HTMLButtonElement>, from: Perspective) => {
    const i = PERSPECTIVE_ORDER.indexOf(from);
    const next = event.key === "ArrowRight" ? PERSPECTIVE_ORDER[(i + 1) % 5] : event.key === "ArrowLeft" ? PERSPECTIVE_ORDER[(i + 4) % 5]
      : event.key === "Home" ? PERSPECTIVE_ORDER[0] : event.key === "End" ? PERSPECTIVE_ORDER[4] : null;
    if (!next) return;
    event.preventDefault();
    refs.current[next]?.focus();
  };
  return <nav className="perspectives" aria-label={label}>
    <div role="tablist" aria-label={label} className="perspective-tablist">
      {PERSPECTIVE_ORDER.map(v => <button key={v} ref={el => { refs.current[v] = el; }} type="button" role="tab" id={`perspective-tab-${v}`}
        aria-selected={v === view} tabIndex={v === view ? 0 : -1}
        disabled={disabled} data-perspective-tab={v} onClick={() => onSelect(v)} onKeyDown={e => move(e, v)}>
        <svg className="perspective-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{ICONS[v]}</svg>
        <span className="perspective-label">{BREAKS[labels[v]] ?? labels[v]}</span>
      </button>)}
    </div>
  </nav>;
}
