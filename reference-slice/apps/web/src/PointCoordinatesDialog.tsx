import { ActionButton } from "./ui/ActionButton.tsx";
import { useEffect, useRef, useState } from "react";
import { coordinateInputValue, parsePointCoordinates, type CoordinatePair } from "./point-coordinates.ts";
import { t } from "./i18n.ts";

export function PointCoordinatesDialog({ initial, onCommit, onClose }: {
  initial?: CoordinatePair; onCommit: (point: CoordinatePair) => Promise<void>; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const locked = useRef(false);
  const [lat, setLat] = useState(initial ? coordinateInputValue(initial[1]) : "");
  const [lon, setLon] = useState(initial ? coordinateInputValue(initial[0]) : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { dialog.current?.showModal(); }, []);
  async function submit() {
    if (locked.current) return;
    const pair = parsePointCoordinates(lat, lon);
    if (!pair) { setError(t.coordinateInvalid); return; }
    locked.current = true; setBusy(true); setError("");
    try { await onCommit(pair); onClose(); }
    catch { setError(t.coordinateSaveFailed); }
    finally { locked.current = false; setBusy(false); }
  }
  return <dialog ref={dialog} className="archive-dialog" aria-labelledby="point-coordinate-title"
    onCancel={e => { e.preventDefault(); if (!locked.current) onClose(); }}>
    <h2 id="point-coordinate-title">{initial ? t.editPointCoordinates : t.pointByCoordinates}</h2>
    <p>{t.coordinateInputHint}</p>
    <form onSubmit={e => { e.preventDefault(); void submit(); }}>
      <label>{t.latitude}<input inputMode="decimal" value={lat} disabled={busy}
        onChange={e => { setLat(e.target.value); setError(""); }}/></label>
      <label>{t.longitude}<input inputMode="decimal" value={lon} disabled={busy}
        onChange={e => { setLon(e.target.value); setError(""); }}/></label>
      {error && <p role="alert">{error}</p>}
      <ActionButton icon="save" label={t.save} type="submit" isDisabled={busy}/>
      <button type="button" disabled={busy} onClick={onClose}>{t.cancel}</button>
    </form>
  </dialog>;
}
