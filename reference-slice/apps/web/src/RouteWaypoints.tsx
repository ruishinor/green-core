import { useRef, useState } from "react";
import { positionKey, waypointName, type WaypointName } from "@gc/domain";
import { Button } from "react-aria-components";
import type { LocalItem } from "./local-db.ts";
import { type Line, MAX_EDITABLE_WAYPOINTS } from "./route-waypoints.ts";
import { t } from "./i18n.ts";

export function RouteWaypoints({ item, onMove, onName, onDownload }: { item: LocalItem; onMove: (expected: Line, from: number, to: number) => Promise<void>; onName: (expected:Line,names:readonly WaypointName[],position:WaypointName["position"],name:string)=>Promise<void>; onDownload?:()=>Promise<string> }) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<"saved" | "failed" | "nameSaved" | "nameFailed" | "downloadFailed" | null>(null);
  const nameSnapshot=useRef<{line:Line;names:readonly WaypointName[]} | null>(null);
  const [nameTarget,setNameTarget]=useState("");
  const [nameInput,setNameInput]=useState("");
  if (item.kind !== "line" || item.geometry?.type !== "LineString") return null;
  const line = item.geometry;
  const positionCounts=new Map<string,number>();
  for(const position of line.coordinates){const key=positionKey(position);positionCounts.set(key,(positionCounts.get(key)??0)+1);}
  const selected=line.coordinates.find(point=>positionKey(point)===nameTarget&&positionCounts.get(nameTarget)===1);
  async function saveName(){
    if(lock.current||!selected||!nameSnapshot.current)return;
    lock.current=true;setBusy(true);setMessage(null);
    try{await onName(nameSnapshot.current.line,nameSnapshot.current.names,selected,nameInput);nameSnapshot.current=null;setMessage("nameSaved");setNameTarget("");setNameInput("");}
    catch{setMessage("nameFailed");}
    finally{lock.current=false;setBusy(false);}
  }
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
      <span>{point.slice(0, 2).join(", ")}{waypointName(item,point)?` — ${waypointName(item,point)}`:""}</span>
      <div className="row-buttons">
        <Button isDisabled={busy || i === 0} onPress={() => void move(i, i - 1)}>{t.waypointUp(i + 1)}</Button>
        <Button isDisabled={busy || i === line.coordinates.length - 1} onPress={() => void move(i, i + 1)}>{t.waypointDown(i + 1)}</Button>
      </div>
    </li>)}</ol>}
    {(line.coordinates.length<=200||!!item.waypointNames?.length)&&<fieldset disabled={busy}>
      <legend>{t.waypointNameHeading}</legend><p>{t.waypointNameDisclosure}</p>
      <label>{t.waypointChoose}<select aria-label={t.waypointChoose} value={selected?nameTarget:""} onChange={e=>{
        const key=e.target.value,point=line.coordinates.find(p=>positionKey(p)===key);
        nameSnapshot.current=point?{line,names:item.waypointNames??[]}:null;
        setNameTarget(key);setNameInput(point?waypointName(item,point)??"":"");setMessage(null);
      }}><option value="">{t.waypointChoose}</option>
      {line.coordinates.map((point,index)=>positionCounts.get(positionKey(point))===1&&(line.coordinates.length<=200||waypointName(item,point))?<option key={positionKey(point)} value={positionKey(point)}>{index+1}. {point.slice(0,2).join(", ")}</option>:null)}</select></label>
      <label>{t.waypointNameLabel}<input aria-label={t.waypointNameLabel} maxLength={80} disabled={!selected} value={nameInput} onChange={e=>setNameInput(e.target.value)}/></label>
      <button disabled={!selected} onClick={()=>void saveName()}>{t.waypointNameSave}</button>
    </fieldset>}
    {message && <p role={message === "failed" || message==="nameFailed" || message==="downloadFailed" ? "alert" : "status"}>{message === "failed" ? t.waypointFailed : message==="downloadFailed"?t.routeDownloadFailed:message==="nameFailed"?t.waypointNameFailed:message==="nameSaved"?t.waypointNameSaved:t.waypointSaved}</p>}
    {onDownload&&<><Button isDisabled={busy} onPress={()=>void download()}>{t.routeDownload}</Button><p>{t.routePrivate}</p></>}
  </details>;
}
