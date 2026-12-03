// C-08 SearchCombobox (handbook Part 3): a text box with an inline list of local suggestions,
// following the APG combobox pattern. Arrow keys move, Enter chooses, Escape closes the list
// first and clears the text second.
import { useId, useState, type ReactNode } from "react";

export type ComboOption = { id: string; label: string };
export function SearchCombobox({ label, listLabel, query, onQuery, options, onChoose, disabled, inputId, labelSlot }: {
  label: string; listLabel?: string; query: string; onQuery: (text: string) => void; options: readonly ComboOption[];
  onChoose: (id: string) => void; disabled?: boolean; inputId?: string; labelSlot?: ReactNode;
}) {
  const auto = useId(), id = inputId ?? `${auto}-input`, list = `${auto}-list`;
  const [open, setOpen] = useState(false), [active, setActive] = useState(-1);
  const shown = open && options.length > 0;
  const choose = (option: ComboOption) => { setOpen(false); setActive(-1); onChoose(option.id); };
  return <div className="search-combobox">
    {labelSlot ?? <label htmlFor={id}>{label}</label>}
    <input id={id} type="search" role="combobox" aria-expanded={shown} aria-controls={list} aria-autocomplete="list"
      aria-activedescendant={shown && active >= 0 ? `${list}-${active}` : undefined} value={query} disabled={disabled} autoComplete="off" maxLength={100}
      onChange={e => { onQuery(e.target.value); setOpen(true); setActive(-1); }}
      onKeyDown={e => {
        if (e.key === "ArrowDown" && options.length) { e.preventDefault(); setOpen(true); setActive(i => Math.min(i + 1, options.length - 1)); }
        else if (e.key === "ArrowUp" && options.length) { e.preventDefault(); setActive(i => Math.max(i - 1, 0)); }
        else if (e.key === "Enter" && shown && active >= 0) { e.preventDefault(); choose(options[active]!); }
        else if (e.key === "Escape" && (shown || query)) { e.preventDefault(); e.stopPropagation(); if (shown) setOpen(false); else onQuery(""); }
      }}/>
    <ul id={list} role="listbox" aria-label={listLabel ?? label} className="combobox-options" hidden={!shown}>
      {options.map((option, i) => <li key={option.id} id={`${list}-${i}`} role="option" aria-selected={i === active} data-active={i === active || undefined}
        onMouseDown={e => e.preventDefault()} onClick={() => choose(option)}>{option.label}</li>)}
    </ul>
  </div>;
}
