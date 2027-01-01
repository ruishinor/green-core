import { useEffect, useId, useRef, useState } from "react";
import { Button } from "react-aria-components";
import type { Geometry } from "@gc/domain";
import { pointReadback } from "./location-readback.ts";
import { pointUtmReadback, utmCopyValue } from "./utm-readback.ts";
import { t } from "./i18n.ts";
import { HelpHint } from "./HelpHint.tsx";
import { CopyButton } from "./CopyContent.tsx";
import { DialogHead, useBackdropClose } from "./ui/CloseButton.tsx";
import { NearbyAddressReadback } from "./NearbyAddressReadback.tsx";

type Options = { allowNearby?: boolean; onUseAddress?: (label: string) => void };

export function LocationReadback({ geometry, ...options }: Options & { geometry: Geometry | null }) {
  const value = pointReadback(geometry);
  if (value === null || geometry?.type !== "Point") return null;
  return <PointReadback key={value} point={geometry} value={value} {...options}/>;
}

function PointReadback({ point, value, allowNearby, onUseAddress }: Options & {
  point: Extract<Geometry, { type: "Point" }>; value: string;
}) {
  const id = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState("");
  const [failed, setFailed] = useState(false);
  const busy = useRef(false);
  const close = () => dialog.current?.close();
  const backdrop = useBackdropClose(close);
  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(""), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  async function copy(text: string, field: string) {
    if (busy.current) return;
    busy.current = true;
    const surface = dialog.current;
    setCopied(""); setFailed(false);
    try {
      await navigator.clipboard.writeText(text);
      if (surface?.open) setCopied(field);
    } catch {
      if (!surface?.open) return;
      setFailed(true);
      const area = document.getElementById(field) as HTMLTextAreaElement | null;
      area?.focus(); area?.select();
    } finally { busy.current = false; }
  }
  const row = (field: string, label: string, hint: string, text: string, action: string) =>
    <div className="coordinate-row">
      <HelpHint label={label} text={hint}><label htmlFor={field}>{label}</label></HelpHint>
      <div className="coordinate-value">
        <span aria-hidden="true">{text}</span>
        <textarea id={field} rows={1} readOnly value={text}/>
      </div>
      <CopyButton name={action} copied={copied === field} onPress={() => void copy(text, field)}/>
    </div>;
  const utm = open && pointUtmReadback(point);
  return <>
    <Button ref={opener} aria-haspopup="dialog" onPress={() => setOpen(true)}>{t.locationReadback}</Button>
    {open && <dialog ref={dialog} className="archive-dialog location-readback" aria-labelledby={id} {...backdrop}
      onClose={() => { setOpen(false); setFailed(false); setCopied(""); opener.current?.focus(); }}>
      <DialogHead id={id} title={t.locationReadback} onClose={close}/>
      {row(id + "-ll", t.locationCoordinates, t.locationDisclosure, value, t.locationCopy)}
      {utm && row(id + "-utm", t.locationUtm, t.locationUtmDisclosure, utmCopyValue(utm), t.locationUtmCopy)}
      <p role="status">{failed ? t.locationCopyFailed : copied ? t.locationCopied : ""}</p>
      {allowNearby && <NearbyAddressReadback lon={point.coordinates[0]} lat={point.coordinates[1]}
        onUse={onUseAddress && (label => { onUseAddress(label); close(); })}/>}
    </dialog>}
  </>;
}
