import { useRef, useState } from "react";
import { Button } from "react-aria-components";
import type { LocalItem } from "./local-db.ts";
import { type Line, MAX_EDITABLE_WAYPOINTS } from "./route-waypoints.ts";
import { t } from "./i18n.ts";

export function RouteWaypoints({ item, onMove, onDownload }: { item: LocalItem; onMove: (expected: Line, from: number, to: number) => Promise<void>; onDownload?:()=>Promise<string> }) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<"saved" | "failed" | "downloadFailed" | null>(null);
  if (item.kind !== "line" || item.geometry?.type !== "LineString") return null;
  const line = item.geometry;
  const move = async (from: number, to: number) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setMessage(null);
    try { await onMove(line, from, to); setMessage("saved"); }
    catch { setMessage("failed"); }
    finally { lock.current = false; setBusy(false); }
  };
  const download = async () => {
    if (!onDownload || lock.current) return;
    lock.current=true;setBusy(true);setMessage(null);
    try {
    const url = URL.createObjectURL(new Blob([await onDownload()], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = t.routeFilename; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {setMessage("downloadFailed");} finally {lock.current=false;setBusy(false);}
  };
  return <details>
    <summary>{t.routeWaypoints} ({line.coordinates.length})</summary>
    <p>{t.routeDisclosure}</p>
    {line.coordinates.length>MAX_EDITABLE_WAYPOINTS?<p>{t.routeTooLong}</p>:<ol>{line.coordinates.map((point, i) => <li key={i}>
      <span>{point.slice(0, 2).join(", ")}</span>
      <div className="row-buttons">
        <Button isDisabled={busy || i === 0} onPress={() => void move(i, i - 1)}>{t.waypointUp(i + 1)}</Button>
        <Button isDisabled={busy || i === line.coordinates.length - 1} onPress={() => void move(i, i + 1)}>{t.waypointDown(i + 1)}</Button>
      </div>
    </li>)}</ol>}
    {message && <p role={message === "saved" ? "status" : "alert"}>{message === "downloadFailed" ? t.routeDownloadFailed : message === "failed" ? t.waypointFailed : t.waypointSaved}</p>}
    {onDownload&&<><Button isDisabled={busy} onPress={()=>void download()}>{t.routeDownload}</Button><p>{t.routePrivate}</p></>}
  </details>;
}
