import { useState } from "react";
import { Button } from "react-aria-components";
import { t, type Language } from "./i18n.ts";
import type { ShelterReferenceRow } from "./shelter-reference.ts";

export function ShelterSearch({ rows, language, onSelect }: {
  rows: ShelterReferenceRow[];
  language: Language;
  onSelect: (shelter: ShelterReferenceRow) => void;
}) {
  const [query, setQuery] = useState("");
  const phrase = query.trim().toLocaleLowerCase(language);
  const matches = phrase ? rows.filter(row =>
    row.address?.toLocaleLowerCase(language).includes(phrase) || row.roomNumber?.includes(phrase),
  ) : [];
  return <>
    <div className="location-search-form">
      <label>{t.shelterSearch}<input type="search" autoComplete="off" maxLength={100}
        value={query} onChange={event => setQuery(event.target.value)} /></label>
    </div>
    {phrase && <p role="status">{t.shelterMatches(matches.length)}</p>}
    {matches.length > 0 && <ul className="location-results">
      {matches.slice(0, 20).map(row => <li key={row.id}>
        <Button className="row" onPress={() => onSelect(row)}>
          <span className="row-title"><strong>{row.address}</strong>
            <span className="row-kind">{t.shelterRoom(row.roomNumber ?? "")} · {t.shelterPlaces(row.places)}</span>
          </span>
        </Button>
      </li>)}
    </ul>}
  </>;
}
