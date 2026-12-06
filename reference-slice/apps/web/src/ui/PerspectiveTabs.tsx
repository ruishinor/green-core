// C-15 Perspective tabs (handbook Part 3, owner decision O-2).
// Tab semantics (tablist / tab / aria-selected) inside the existing navigation
// landmark. Phones show it as one bottom bar with five icon tabs; desktop as a
// top row. Activation is manual (Enter or Space), because leaving a perspective
// may first ask about unsaved changes (N-5, N-7). Arrow keys move between tabs.
import { useRef, type KeyboardEvent } from "react";

export type Perspective = "map" | "list" | "plan" | "brief" | "library";
export const PERSPECTIVE_ORDER: readonly Perspective[] = ["map", "list", "plan", "brief", "library"];

const ICONS: Record<Perspective, string> = {
  map: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
  list: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
  plan: "M4 5h4v4H4zM11 7h9M4 15h4v4H4zM11 17h9",
  brief: "M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7",
  library: "M4 4h4v16H4zM10 4h4v16h-4zM16 5l4 1-3 14-4-1z",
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
        <svg className="perspective-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={ICONS[v]}/></svg>
        <span className="perspective-label">{BREAKS[labels[v]] ?? labels[v]}</span>
      </button>)}
    </div>
  </nav>;
}
