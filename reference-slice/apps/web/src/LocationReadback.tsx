import { useState } from "react";
import { Button } from "react-aria-components";
import type { Geometry } from "@gc/domain";
import { pointReadback } from "./location-readback.ts";
import { pointUtmReadback, utmCopyValue, type UtmReadback } from "./utm-readback.ts";
import { t } from "./i18n.ts";
import { HelpHint } from "./HelpHint.tsx";
import { NearbyAddressReadback } from "./NearbyAddressReadback.tsx";

export function LocationReadback({ geometry, allowNearby = false, onUseAddress }: { geometry: Geometry | null; allowNearby?: boolean; onUseAddress?: (label: string) => void }) {
  const value = pointReadback(geometry);
  return value === null || geometry?.type !== "Point" ? null : <PointReadback key={value} value={value} utm={pointUtmReadback(geometry)} lon={geometry.coordinates[0]} lat={geometry.coordinates[1]} allowNearby={allowNearby} onUseAddress={onUseAddress}/>;
}

function PointReadback({ value, utm, lon, lat, allowNearby, onUseAddress }: { value: string; utm: UtmReadback | null; lon: number; lat: number; allowNearby: boolean; onUseAddress?: (label: string) => void }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<"idle" | "copied" | "failed">("idle");
  const [busy, setBusy] = useState(false);
  async function copy(text: string) {
    setBusy(true);
    setResult("idle");
    try {
      // A deliberate user action only. No geolocation, network or map request.
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("failed");
    } finally {
      setBusy(false);
    }
  }
  return <details className="location-readback" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>{t.locationReadback}</summary>
    <HelpHint label={t.locationReadback} text={t.locationDisclosure}/>
    <label>{t.locationCoordinates}<input readOnly value={value}/></label>
    <Button isDisabled={busy} onPress={() => void copy(value)}>{t.locationCopy}</Button>
    {utm && <>
      <label>{t.locationUtm}<input readOnly value={utmCopyValue(utm)}/></label>
      <HelpHint label={t.locationUtm} text={t.locationUtmDisclosure}/>
      <Button isDisabled={busy} onPress={() => void copy(utmCopyValue(utm))}>{t.locationUtmCopy}</Button>
    </>}
    {result !== "idle" && <p role="status">{result === "copied" ? t.locationCopied : t.locationCopyFailed}</p>}
    {open && allowNearby && <NearbyAddressReadback lon={lon} lat={lat} onUse={onUseAddress}/>}
  </details>;
}
