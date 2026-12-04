import { useEffect, useRef, useState } from "react";
import { CloseButton } from "./ui/CloseButton.tsx";
import { Button } from "react-aria-components";
import { ADDRESS_RADIUS_METRES, lookupNearbyAddresses, type NearbyAddress } from "./nearby-address.ts";
import { CopyContent } from "./CopyContent.tsx";
import { t } from "./i18n.ts";

export function NearbyAddressReadback({ lon, lat, onUse }: { lon: number; lat: number; onUse?: (label: string) => void }) {
  const request = useRef<AbortController | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "failed" | "offline" | "done">("idle");
  const [rows, setRows] = useState<NearbyAddress[]>([]);
  useEffect(() => () => { request.current?.abort(); request.current = null; }, []);
  function cancel() {
    const active = request.current;
    request.current = null;
    active?.abort();
    setRows([]);
    setState("idle");
  }
  async function lookup() {
    if (request.current) return;
    setRows([]);
    if (!navigator.onLine) { setState("offline"); return; }
    const active = new AbortController();
    request.current = active;
    setState("loading");
    const timer = window.setTimeout(() => active.abort(), 8000);
    try {
      const found = await lookupNearbyAddresses(lon, lat, active.signal);
      if (request.current === active) { setRows(found); setState("done"); }
    } catch {
      if (request.current === active) setState("failed");
    } finally {
      window.clearTimeout(timer);
      if (request.current === active) request.current = null;
    }
  }
  return <section aria-label={t.nearbyAddressTitle}>
    <p>{t.nearbyAddressPrivacy}</p>
    <Button isDisabled={state === "loading"} onPress={() => void lookup()}>{t.nearbyAddressLookup}</Button>
    {state === "loading" && <><p role="status">{t.nearbyAddressLoading}</p><Button onPress={cancel}>{t.cancel}</Button></>}
    {state === "offline" && <p role="status">{t.nearbyAddressOffline}</p>}
    {state === "failed" && <p role="alert">{t.nearbyAddressFailed}</p>}
    {state === "done" && <div className="corner-close-host">
      <CloseButton className="corner" onPress={cancel}/>
      <p role="status">{rows.length ? t.nearbyAddressResult(ADDRESS_RADIUS_METRES) : t.nearbyAddressEmpty(ADDRESS_RADIUS_METRES)}</p>
      {rows.length > 0 && <ul>{rows.map((row, i) => <li key={i} className="copy-row"><span>{row.address} · {row.municipality} · {Math.round(row.distance)} m</span><CopyContent value={[row.address,row.municipality].filter(Boolean).join(", ")} label={t.locationQuery}/>{onUse && <Button onPress={() => onUse(t.nearAddress(row.address))}>{t.useAsLocationLabel}</Button>}</li>)}</ul>}
      <p>{t.nearbyAddressMeaning} <a href="https://www.kartverket.no/" target="_blank" rel="noreferrer">© Kartverket</a></p>
    </div>}
  </section>;
}
